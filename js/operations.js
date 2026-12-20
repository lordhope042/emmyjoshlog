export function downloadFile(name, body, type='text/plain') {
  const url = URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function thread(messages,escape) {
  return (messages||[]).map(message=>{
    const role=message.role||message.senderRole;
    const body=String(message.body||'');
    if (role==='SCREENSHOT') return /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(body)
      ? '<details><summary>View screenshot</summary><img class="ops-shot" loading="lazy" alt="Support screenshot" src="'+body+'"></details>' : '';
    return '<div class="ops-message"><b>'+({ORDER:'Order reference',ADMIN:'Support',CUSTOMER:'Customer'}[role]||'Message')+'</b><p>'+escape(body)+'</p></div>';
  }).join('');
}

export async function screenshotData(file) {
  if (!file?.size) return undefined;
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>6*1024*1024)
    throw Error('Choose a PNG, JPEG or WebP up to 6 MB.');
  const image=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    for(const edge of [1400,1100,850,650,500]) {
      const scale=Math.min(1,edge/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL('image/jpeg',0.78);
      if(encoded.length<=72000) return encoded;
    }
    throw Error('Crop your screenshot and try again.');
  } finally { image.close(); }
}

export function reportRows(report,period) {
  return report.days.filter(row=>row.day>=report.ranges[period] && row.day<=report.ranges.today);
}

export function totals(days) {
  return days.reduce((sum,row)=>{
    sum.count+=Number(row.sales);
    sum.revenue+=Math.round(Number(row.revenue)*100);
    sum.missing+=Number(row.missing);
    sum.margin+=Math.round(Number(row.margin||0)*100);
    return sum;
  },{count:0,revenue:0,missing:0,margin:0});
}

export function salesCSV(days) {
  const records=[['Date (WAT)','Completed orders','Revenue (NGN)','Gross profit (NGN)','Missing costs']];
  for(const day of days) records.push([day.day,day.sales,Number(day.revenue).toFixed(2),Number(day.missing)?'':Number(day.margin).toFixed(2),day.missing]);
  return '\uFEFF'+records.map(row=>row.join(',')).join('\r\n');
}
