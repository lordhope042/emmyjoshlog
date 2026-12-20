const router = require('express').Router();
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// GET /api/v1/transactions — customer transaction history (append-only ledger view).
router.get('/', async (req, res, next) => {
  try {
    const take = Math.min(parseInt(req.query.limit || '50', 10) || 50, 100);
    const {q,from,to}=req.query;
    const where={userId:req.user.id};
    const validDay=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
    if ((from&&!validDay(from))||(to&&!validDay(to))||(from&&to&&from>to)) return res.status(400).json({error:'Check your date range.'});
    if (from||to) {
      where.createdAt={};
      if(from) where.createdAt.gte=new Date(from+'T00:00:00+01:00');
      if(to) where.createdAt.lt=new Date(Date.parse(to+'T00:00:00+01:00')+86400000);
    }
    if(typeof q==='string' && q.trim()){
      const match={contains:q.trim().slice(0,120),mode:'insensitive'};
      where.OR=[{reference:match},{description:match}];
    }
    const skip=Math.max(0,parseInt(req.query.offset,10)||0);
    const transactions = await prisma.walletTransaction.findMany({
      where, skip,
      orderBy: [{createdAt:'desc'},{id:'desc'}],
      take:take+1,
      select: {
        id: true, type: true, amount: true, currency: true,
        reference: true, status: true, description: true, createdAt: true,
      },
    });
    res.json({ transactions:transactions.slice(0,take), more:transactions.length>take });
  } catch (e) { next(e); }
});

module.exports = router;
