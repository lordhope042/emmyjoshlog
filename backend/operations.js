'use strict';
const { randomUUID } = require('node:crypto');

function periods(now = Date.now()) {
  const local = new Date(now + 3600000);
  const day = local.toISOString().slice(0,10);
  const week = new Date(local.getTime() - ((local.getUTCDay()+6)%7)*86400000);
  return { today:day, week:week.toISOString().slice(0,10), month:day.slice(0,8)+'01' };
}

const salesSQL = `SELECT to_char(o."createdAt" + interval '1 hour','YYYY-MM-DD') AS day,
  count(*) AS sales, sum(o.total) AS revenue,
  count(*) FILTER (WHERE c.cost_minor IS NULL OR c.currency <> 'NGN') AS missing,
  sum(o.total - c.cost_minor / 100.0) FILTER (WHERE c.currency='NGN') AS margin
  FROM "Order" o LEFT JOIN ej_checkout_orders c ON c.order_id=o.id
  WHERE o.status='COMPLETED' AND o.currency='NGN' AND o."createdAt" >= ?
  GROUP BY 1 ORDER BY 1 DESC`;

async function railway(create) {
  const token = process.env.BACKUP_RAILWAY_PROJECT_TOKEN;
  const volumeInstanceId = process.env.BACKUP_DATABASE_VOLUME_INSTANCE_ID;
  if (!token || !volumeInstanceId) return { configured:false };
  const field = create ? 'volumeInstanceBackupCreate' : 'volumeInstanceBackupList';
  const query = (create ? 'mutation' : 'query') + ' Backup($volumeInstanceId: String!) { ' +
    field + '(volumeInstanceId: $volumeInstanceId)' + (create ? '' : ' { createdAt expiresAt }') + ' }';
  const response = await fetch('https://backboard.railway.com/graphql/v2', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json','Project-Access-Token':token},
    body:JSON.stringify({query, variables:{volumeInstanceId}})
  });
  const body = await response.json();
  if (!response.ok || body.errors?.length || !body.data?.[field]) throw new Error('Backup service unavailable');
  return create ? {configured:true} : {configured:true, backups:body.data[field]};
}

function mount({router, db, auth, writeAuth, use, rows, exec, inTransaction, apiError, audit}) {
  router.get('/reports', auth, use(async (req,res) => {
    const ranges = periods();
    const from = new Date([ranges.week,ranges.month].sort()[0]+'T00:00:00+01:00');
    const [days, ledger, exceptions, retained] = await Promise.all([
      rows(db(),salesSQL,[from]),
      rows(db(),`SELECT reference, type, amount, currency, status, "createdAt" FROM "WalletTransaction" ORDER BY "createdAt" DESC LIMIT 10`),
      rows(db(),`SELECT count(*) OVER() AS n, coalesce(p."providerReference",w."providerReference") AS reference,
        p.amount AS paid,w.amount AS credited FROM "Payment" p FULL JOIN "WalletTransaction" w
        ON w."providerReference"=p."providerReference"
        WHERE (p.provider='pocketfi' AND p.status='SUCCESS' OR w.type='WALLET_CREDIT' AND w."providerReference" IS NOT NULL)
        AND (p.id IS NULL OR w.id IS NULL OR p."userId" IS DISTINCT FROM w."userId"
        OR p.amount<>w.amount OR p.currency<>w.currency OR p.status<>'SUCCESS' OR w.status<>'COMPLETED' OR w.type<>'WALLET_CREDIT') ORDER BY coalesce(p."createdAt",w."createdAt") DESC LIMIT 20`),
      rows(db(),`SELECT count(*) OVER() AS n,"eventId",status,"createdAt" FROM "WebhookEvent" WHERE status IN ('CONFLICT','RECONCILIATION','FAILED') ORDER BY "createdAt" DESC LIMIT 20`)
    ]);
    res.json({ranges, days, ledger, exceptions, events:retained, mismatches:Number(exceptions[0]?.n||0), retained:Number(retained[0]?.n||0)});
  }));
  router.get('/activity',auth,use(async (req,res)=>{
    const events = await rows(db(),`SELECT action,actor_email,created_at FROM ej_admin_audit_events
      WHERE action IN ('LOGIN_SUCCESS','LOGIN_FAILED') ORDER BY created_at DESC LIMIT 50`);
    res.json({events});
  }));
  router.get('/backups',auth,use(async (req,res)=>res.json(await railway(false))));
  let nextBackup = 0;
  router.post('/backups',auth,writeAuth,use(async (req,res)=>{
    if (Date.now()<nextBackup) throw apiError(429,'backup_pending','Wait before requesting another backup.');
    if (!process.env.BACKUP_RAILWAY_PROJECT_TOKEN || !process.env.BACKUP_DATABASE_VOLUME_INSTANCE_ID)
      throw apiError(503,'backup_disabled','Backups are not configured.');
    nextBackup = Date.now()+60000;
    await audit(db(),req.admin,'BACKUP_REQUESTED',null,{});
    res.json(await railway(true));
  }));
  router.get('/tickets',auth,use(async (req,res)=>{
    const page=Math.min(100000,Math.max(0,parseInt(req.query.page,10)||0));
    const tickets=await rows(db(),`SELECT t.id,t.subject,t.status,t."updatedAt",u.email,
      (SELECT json_agg(json_build_object('role',m."senderRole",'body',m.body) ORDER BY m."createdAt",m.id)
       FROM "SupportMessage" m WHERE m."ticketId"=t.id) AS messages
      FROM "SupportTicket" t JOIN "User" u ON t."userId"=u.id
      ORDER BY (t.status='OPEN') DESC, t."updatedAt" DESC,t.id LIMIT 16 OFFSET ?`,[page*15]);
    res.json({tickets:tickets.slice(0,15),more:tickets.length>15});
  }));
  router.post('/tickets/:id',auth,writeAuth,use(async(req,res)=>{
    const id=req.params.id;
    const message=typeof req.body?.message==='string'?req.body.message.trim():'';
    const status=req.body?.resolve===true?'CLOSED':'ANSWERED';
    if (!message || message.length>4000) throw apiError(400,'invalid_reply','Enter a reply up to 4,000 characters.');
    await inTransaction(db(),async tx=>{
      const [ticket]=await rows(tx,'SELECT status,"updatedAt" FROM "SupportTicket" WHERE id=? FOR UPDATE',[id]);
      if (!ticket || ticket.status==='CLOSED' || new Date(ticket.updatedAt).getTime()!==Date.parse(req.body.updatedAt))
        throw apiError(409,'ticket_changed','Refresh this ticket before replying.');
      await exec(tx,`INSERT INTO "SupportMessage" (id,"ticketId","senderRole",body,"createdAt") VALUES (?,?,'ADMIN',?,CURRENT_TIMESTAMP(3))`,[randomUUID(),id,message]);
      await exec(tx,`UPDATE "SupportTicket" SET status=?, "updatedAt"=CURRENT_TIMESTAMP(3) WHERE id=?`,[status,id]);
      await audit(tx,req.admin,'SUPPORT_'+status,id,{});
    });
    res.json({ok:true});
  }));
}
module.exports={mount,periods,salesSQL,railway};
