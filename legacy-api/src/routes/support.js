const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../db');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

const ticketSchema = z.object({
  orderReference: z.string().trim().max(120).optional(),
  screenshot: z.string().max(72000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/).optional(),
  subject: z.string().trim().min(3).max(160),
  body: z.string().trim().min(3).max(4000),
});

const ticketLimit = require('express-rate-limit')({windowMs:15*60*1000,max:15,standardHeaders:true,legacyHeaders:false,keyGenerator:req=>'ticket-'+req.user.id});
router.post('/tickets', ticketLimit, validate('body', ticketSchema), async (req, res, next) => {
  try {
    const {orderReference,screenshot,body}=req.body;
    const messages=[{senderRole:'CUSTOMER',body}];
    if(orderReference) {
      const order=await prisma.order.findFirst({where:{userId:req.user.id,OR:[{orderReference},{id:orderReference}]},select:{orderReference:true}});
      if (!order) return res.status(400).json({error:'Check your order reference.'});
      messages.push({senderRole:'ORDER',body:order.orderReference});
    }
    if (screenshot) messages.push({senderRole:'SCREENSHOT',body:screenshot});
    const ticket = await prisma.supportTicket.create({
      data: {
        userId: req.user.id,
        subject: req.body.subject,
        messages: { create: messages },
      },
      include: { messages: true },
    });
    res.status(201).json({ ticket });
  } catch (e) { next(e); }
});

router.get('/tickets', async (req, res, next) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: req.user.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
      orderBy: { updatedAt: 'desc' }, take: 30,
    });
    res.json({ tickets });
  } catch (e) { next(e); }
});

module.exports = router;
