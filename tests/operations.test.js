'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {periods,mount,salesSQL} = require('../backend/operations');
const {toPostgres}=require('../backend/sql-translate');

test('Lagos uses Monday as the start of the week even across a month boundary',()=>{
  assert.deepEqual(periods(Date.parse('2026-12-31T23:00:00Z')), {today:'2027-01-01',week:'2026-12-28',month:'2027-01-01'});
  assert.equal(periods(Date.parse('2026-12-20T23:00Z')).week,'2026-12-21');
  assert.match(toPostgres(salesSQL),/o\."createdAt" >= \$1/);
});
test('CSV marks incomplete gross profit and preserves exact cents',async()=>{
  const {reportRows,totals,salesCSV}=await import('../js/operations.js');
  const days=[{day:'2026-12-01',sales:2,revenue:'0.29',missing:0,margin:'-0.12'},
    {day:'2026-12-20',sales:1,revenue:'50.00',missing:1,margin:null}];
  const report={days,ranges:periods(Date.parse('2026-12-20T09:00Z'))};
  assert.equal(reportRows(report,'week').length,1);
  assert.equal(reportRows(report,'today')[0].day,'2026-12-20');
  assert.deepEqual(totals(reportRows(report,'month')),{count:3,revenue:5029,margin:-12,missing:1});
  assert.match(salesCSV(days),/50.00,,1$/);
  assert.match(salesCSV(days),/0.29,-0.12,0/);
});
test('only JPEG attachments render and ticket text is escaped',async()=>{
  const {thread}=await import('../js/operations.js');
  const markup=thread([{role:'CUSTOMER',body:'<test>'},{role:'SCREENSHOT',body:'data:image/svg+xml,bad'}],s=>s.replace('<','&lt;'));
  assert.doesNotMatch(markup,/<test>|<img/);
  assert.match(markup,/&lt;test/);
});
test('admin writes require the existing session and CSRF guards, stale replies cannot write',async()=>{
  const endpoints={};
  const router={get:(path,...chain)=>{endpoints[path]=chain},post:(path,...chain)=>{endpoints['POST '+path]=chain}};
  const auth=()=>{}, writeAuth=()=>{};
  let writes=0;
  mount({router,auth,writeAuth,use:f=>f,db:()=>({}),inTransaction:(_,fn)=>fn({}),
    rows:async()=>[{status:'OPEN',updatedAt:new Date(10000)}],exec:async()=>{writes++},apiError:status=>new Error(String(status))});
  for(const [name,chain] of Object.entries(endpoints)){
    assert.equal(chain[0],auth);
    if(name.startsWith('POST')) assert.equal(chain[1],writeAuth);
  }
  const reply=endpoints['POST /tickets/:id'].at(-1);
  await assert.rejects(reply({params:{id:'fixture'},body:{message:'Received',updatedAt:new Date(0).toISOString()}}),/409/);
  assert.equal(writes,0);
});