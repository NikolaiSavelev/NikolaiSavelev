// Shared by the Sunday snapshot and the on-screen report. All dates are ISO calendar dates.
export function familyReport(data,from,to,weekly=false) {
  const money=data.money.filter(m=>!m.transfer && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.date<=to);
  const plus=(d,n)=>new Date(Date.parse(d+"T12:00Z")+86400000*n).toISOString().slice(0,10);
  const cents=n=>Math.round(n*100)/100;
  const sum=(rows,type)=>cents(rows.reduce((s,m)=>s+(!type||m.type===type?+m.amount||0:0),0));
  const rows=money.filter(m=>m.date>=from);
  const inc=sum(rows,"in"),out=sum(rows,"out"),save=sum(rows,"save");
  const delta=cents(inc-out-save);
  const groups=type=>{
    const cats=new Map();
    for(const m of rows)if(m.type===type){
      const cat=String(m.cat||"Другое");
      cats.set(cat,cents((cats.get(cat)||0)+(+m.amount||0)));
    }
    return [...cats].sort((a,b)=>b[1]-a[1]);
  };
  const pots=data.funds.map(f=>{
    const into=m=>m.type==="save"&&m.fund===f.id;
    const change=sum(rows.filter(into)),balance=sum(money.filter(into));
    return {title:f.title,change,balance,target:+f.target||0};
  });
  const report={from,to,inc,out,save,delta,expenses:groups("out"),income:groups("in"),pots,count:rows.length};
  if(!weekly)return report;
  const ym=to.slice(0,7),nextEnd=plus(to,7);
  const upcoming=[],late=[];
  const add=(title,date,amount,key)=>{
    if(date>nextEnd||money.some(m=>m.payKey===key))return;
    (date<=to?late:upcoming).push({title,date,amount:cents(+amount||0)});
  };
  for(const p of data.once)if(p.date)add(p.title,p.date,p.amount,"once:"+p.id);
  for(const month of new Set([ym,nextEnd.slice(0,7)])){
    const lastDay=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
    for(const p of [...data.payments,...data.debts.filter(d=>d.balance>0&&d.payment>0).map(d=>({...d,isDebt:true}))]){
      const date=month+"-"+String(Math.min(lastDay,Math.max(1,+p.day||1))).padStart(2,"0");
      const made=p.createdAt?new Date(+p.createdAt+10800000).toISOString().slice(0,10):"";
      if(made>date)continue;
      const amount=p.isDebt?Math.min(+p.payment,+p.balance+Math.round(p.balance*(+p.rate||0)/1200)):+p.amount;
      add(p.title,date,amount,(p.isDebt?"d:":"p:")+p.id+":"+month);
    }
  }
  const byDay=(a,b)=>a.date.localeCompare(b.date);
  const current=money.filter(m=>m.date.startsWith(ym));
  const available=cents((+data.opening[ym]||0)+sum(current,"in")-sum(current,"out")-sum(current,"save"));
  const needed=Math.max(0,cents(sum(upcoming)+sum(late)-available));
  return {...report,upcoming:upcoming.sort(byDay),late:late.sort(byDay),available,needed,nextEnd};
}
