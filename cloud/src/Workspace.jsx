import React,{useEffect,useRef,useState} from 'react'
import {mark} from './brand'
import {position,sum,round} from './model'
const cash=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
const info={
Dashboard:['◫','Business overview','Sales, production and monthly commitments at a glance.'],
Sales:['↗','Revenue','Invoice packed products, track credit and collect outstanding balances.'],
Dispatch:['⇥','Delivery','Prepare vehicle dispatches, record gate-out and keep every invoice linked to its delivery.'],
Purchase:['↙','Procurement','Order grain in tonnes and receive it into stock at landed cost.'],
Quality:['✓','Quality lab','Release accepted raw lots, retain test history and independently review deviations.'],
Stock:['▦','Products & stock','Check available grain, packed products and empty bags.'],
Mill:['⌁','Production','Track running batches, record packed output and calculate selling prices.'],
Masters:['◎','Setup','Manage products, bag stock, business contacts and operating rates.'],
Expenses:['₹','Cash outflow','Track monthly commitments, loan instalments and one-time spending.'],
Vehicles:['◇','Transport','Review fuel usage, servicing and running costs by vehicle.'],
Employees:['◉','Team','Manage worker profiles, bank details and monthly salary commitments.'],
'Plant position':['▥','Insights','Compare billed sales with commitments and plan the remaining days.'],
Users:['♙','Access control','Manage staff accounts and module access for this mill.'],
Settings:['⚙','System settings','Local storage, backup, recovery, software updates and release history.'],
Clients:['◎','Platform administration','Onboard mills and maintain the directory of local and cloud clients.']}
const groups=[['Overview','Dashboard'],['Transactions','Sales','Purchase'],['Delivery','Dispatch'],['Products & operations','Quality','Stock','Mill','Masters'],['Finance','Expenses','Vehicles'],['People','Employees'],['Insights & control','Plant position','Users','Clients','Settings']]
export function Workspace({d,page,pages,go,day,setDay,logout,children,actions,limit}){
 const [menu,toggle]=useState(false),[query,Q]=useState(''),search=useRef()
 useEffect(()=>{function keys(e){if((e.metaKey||e.ctrlKey)&&e.key==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();search.current?.focus()}if(e.key==='Escape'){toggle(false);Q('')}}window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)},[])
 const [icon,title,desc]=info[page]||['','Access','Ask your administrator to assign modules.'],initials=d.user.login.slice(0,2).toUpperCase()
 function navigate(m,s=''){toggle(false);Q('');go(m,s);window.scrollTo(0,0)}
 const matches=pages.flatMap(m=>[m,...(d[m]||[]).flatMap(r=>{const items=[];if(r.name||r.login)items.push({name:r.name||r.login,detail:r.type||m,filter:r.name||r.login});if(r.customer)items.push({name:r.customer,detail:'Customer · Sales',filter:r.customer});if(r.number)items.push({name:'#'+r.number,detail:`${r.customer||m} · ${r.date}`,filter:'#'+r.number});return items})].filter(x=>typeof x==='string'?x.toLowerCase().includes(query.toLowerCase()):`${x.name} ${x.detail}`.toLowerCase().includes(query.toLowerCase())).map(x=>[m,x])).slice(0,9)
 return <div className="app-shell">{menu&&<button aria-label="Dismiss navigation" className="veil" onClick={()=>toggle(false)}/>}
 <aside className={'sidebar '+(menu?'open':'')}><div className="brand"><img src={mark} alt=""/><div><b>AARTHA</b><small>MILL EDITION</small></div></div>
 <div className="company-switch"><span className="company-dot"/><div><strong>{d.name||'AARTHA'}</strong><small>{d.mode||'Owner'} workspace</small></div></div>
 <nav id="nav">{groups.map(([label,...all])=>{let links=all.filter(m=>pages.includes(m));return links.length?<React.Fragment key={label}><div className="nav-label">{label.toUpperCase()}</div>{links.map(m=><button className={'nav-item '+(m===page?'active':'')} key={m} onClick={()=>navigate(m)}><span>{info[m][0]}</span>{m}</button>)}</React.Fragment>:null})}</nav>
 <div className="sidebar-bottom"><div className="user-avatar">{initials}</div><div className="user-meta"><b>{d.user.login}</b><small>{d.user.role}</small></div><button className="icon-button" onClick={logout} aria-label="Sign out">↪</button></div></aside>
 <main className="main-area"><header className="topbar"><button className="mobile-menu" aria-label="Open navigation" onClick={()=>toggle(true)}>☰</button><div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{page}</strong></div>
 <div className="topbar-right">{['Dashboard','Plant position','Vehicles'].includes(page)&&<label className="financial-period-control"><span>Through</span><input type="date" aria-label="Through date" max={limit} value={day} onChange={e=>e.target.value&&e.target.value<=limit&&setDay(e.target.value)}/></label>}
 <div className="global-search-wrap"><span className="global-search-icon">⌕</span><input ref={search} className="global-search-input" aria-label="Search all mill records" placeholder="Search anything…" value={query} onChange={e=>Q(e.target.value)}/><kbd className="global-search-shortcut">⌘ K</kbd>{query&&<div className="results">{matches.length?matches.map(([m,x],i)=>{const name=typeof x==='string'?x:x.name;return <button key={i} onClick={()=>navigate(m,typeof x==='string'?'':x.filter)}><b>{name}</b><small>{typeof x==='string'?m:x.detail}</small></button>}):'No matches'}</div>}</div>
 <span className="local-indicator"><i/>{d.mode==='Local'?'Live · this computer':d.mode||'Directory'}</span><div className="top-avatar">{initials}</div><button className="btn sm logout-top" onClick={logout}>↪ Logout</button></div></header>
 <div className="content"><div className="page-head"><div><div className="eyebrow">{title}</div><h1>{page==='Dashboard'?'Good '+(new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'):page}</h1><p>{desc}</p></div><div className="tools">{actions}</div></div>{children}</div>
 <footer className="app-footer"><span>AARTHA · CLARITY · CONTROL · GROWTH</span><span>Mill Edition · {d.mode||'Client directory'}</span></footer></main></div>
}
function Tiles({items}){return <div className="stat-grid">{items.map(([label,value,foot,pct],i)=><div key={label} className="card stat-card" style={{'--tone':['#2476cb','#129987','#e98930','#695dcc'][i%4]}}><div className="stat-top"><span className="stat-label">{label}</span><span className="mini" style={{'--p':Math.max(0,Math.min(100,pct))+'%'}}><i>{Math.round(pct)}%</i></span></div><div className="stat-value">{value}</div><div className="stat-foot">{foot}</div></div>)}</div>}
const chartColors=['#2874c8','#09a6b5','#f28a2e','#7562ce','#23a77d']
function Hint({label,value,detail}){return <span className="chart-hint" tabIndex="0" data-tooltip={`${label}: ${value}${detail?` · ${detail}`:''}`} aria-label={`${label}: ${value}${detail?`, ${detail}`:''}`}><span className="hint-bubble" role="tooltip">{label}<b>{value}</b>{detail&&<small>{detail}</small>}</span></span>}
function RevenueBars({sales,day}){
 const trend=Array.from({length:6},(_,i)=>{const dt=new Date(Date.parse(day+'T00:00:00Z')-(5-i)*86400000),key=dt.toISOString().slice(0,10);return {date:key,value:sales.filter(s=>s.date===key).reduce((n,s)=>n+s.total,0)}}),peak=Math.max(1,...trend.map(t=>t.value))
 return <div className="bar-chart" role="img" aria-label="Invoiced sales during the last six days">{trend.map(item=><div className="bar-column" key={item.date}><Hint label={item.date} value={cash(item.value)} detail="Invoiced sales"/><div className="bar-track"><i style={{height:`${Math.max(3,item.value/peak*100)}%`}}/></div><small>{item.date.slice(-2)}</small></div>)}</div>
}
function ProductMix({sales}){
 const values={};sales.forEach(sale=>(sale.lines?.length?sale.lines:[{name:sale.name,total:sale.total}]).forEach(line=>{values[line.name]=(values[line.name]||0)+(line.total??line.kg*line.rate-(line.discount||0))}))
 const items=Object.entries(values).sort((a,b)=>b[1]-a[1]).slice(0,5),total=items.reduce((n,item)=>n+item[1],0)
 return <div className="mix-list">{items.length?items.map(([name,value],i)=><div className="mix-row" key={name}><span className="mix-name"><i style={{background:chartColors[i]}}/>{name}</span><div className="mix-track"><i style={{width:`${total?value/total*100:0}%`,background:chartColors[i]}}/></div><Hint label={name} value={cash(value)} detail={`${total?Math.round(value/total*100):0}% of sales`}/><b>{total?Math.round(value/total*100):0}%</b></div>):<p className="empty">Invoice products to see the sales mix.</p>}</div>
}
function ChannelMix({sales}){
 const values={};sales.forEach(sale=>values[sale.customer]=(values[sale.customer]||0)+sale.total);const items=Object.entries(values).sort((a,b)=>b[1]-a[1]).slice(0,5),total=items.reduce((n,item)=>n+item[1],0)
 return <div className="channel-list">{items.map(([name,value],i)=><div className="channel-row" key={name}><span>{name}</span><Hint label={name} value={cash(value)} detail={`${total?Math.round(value/total*100):0}% of customer sales`}/><b>{cash(value)}</b><small>{total?Math.round(value/total*100):0}%</small></div>)}</div>
}
function TargetBars({revenue,budget}){
 const pct=budget?Math.min(100,revenue/budget*100):0
 return <div className="target-chart"><div><span>Sales</span><div className="target-track"><i style={{width:`${pct}%`}}/></div><b>{cash(revenue)}</b><Hint label="Invoiced sales" value={cash(revenue)} detail={`${Math.round(pct)}% of commitments`}/></div><div><span>Commitments</span><div className="target-track commitments"><i style={{width:'100%'}}/></div><b>{cash(budget)}</b><Hint label="Monthly commitments" value={cash(budget)} detail={`${cash(Math.max(0,budget-revenue))} left to cover`}/></div></div>
}
function CommitmentDonut({mix,total}){
 const [active,setActive]=useState(null),sumTotal=mix.reduce((n,item)=>n+item[1],0);let start=0
 const segments=mix.filter(item=>item[1]>0).map(([label,value,color])=>{const angle=total?value/total*360:0,segment={label,value,color,start,end:start+angle};start+=angle;return segment}),current=active===null?{label:'Monthly commitments',value:total,detail:'All expense categories'}:{...segments[active],detail:`${total?Math.round(segments[active].value/total*100):0}% of commitments`}
 return <div className="donut-layout"><div className="donut-interactive" role="img" aria-label="Monthly commitments by expense category"><svg viewBox="0 0 160 160">{segments.map((segment,index)=>{const a=segment.start*Math.PI/180-Math.PI/2,b=segment.end*Math.PI/180-Math.PI/2,large=segment.end-segment.start>180?1:0,p1=[80+62*Math.cos(a),80+62*Math.sin(a)],p2=[80+62*Math.cos(b),80+62*Math.sin(b)],q1=[80+34*Math.cos(b),80+34*Math.sin(b)],q2=[80+34*Math.cos(a),80+34*Math.sin(a)];return <path key={segment.label} d={`M${p1}A62 62 0 ${large} 1 ${p2}L${q1}A34 34 0 ${large} 0 ${q2}Z`} fill={`url(#donut-${index})`} tabIndex="0" role="button" aria-label={`${segment.label}: ${cash(segment.value)}`} onMouseEnter={()=>setActive(index)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(index)} onBlur={()=>setActive(null)} onClick={()=>setActive(active===index?null:index)}><title>{segment.label} · {cash(segment.value)}</title><defs><linearGradient id={`donut-${index}`} x2="1" y2="1"><stop stopColor={segment.color} stopOpacity=".72"/><stop offset="1" stopColor={segment.color}/></linearGradient></defs></path>})}<text x="80" y="76" textAnchor="middle" className="donut-value">{cash(current.value)}</text><text x="80" y="93" textAnchor="middle" className="donut-caption">{current.label}</text></svg></div><div className="donut-legend">{mix.map(([label,value,color],i)=><button key={label} onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(i)} onBlur={()=>setActive(null)} onClick={()=>setActive(active===i?null:i)}><i style={{background:color}}/><span>{label}</span><b>{cash(value)}</b><Hint label={label} value={cash(value)} detail={`${total?Math.round(value/total*100):0}% of commitments`}/></button>)}</div></div>
}
export function Board({d,day,plant}){
 const q=position(d,day),runs=d.Mill.filter(b=>b.closed?.startsWith(day.slice(0,7))&&b.closed<=day),kg=sum(runs,b=>b.kgOut),input=sum(runs,b=>b.kg),gross=q.revenue-sum(q.sales,s=>s.cost),cost=sum(runs,b=>b.total),due=sum(d.Sales,r=>r.total-r.paid)
 const trend=Array.from({length:14},(_,i)=>{let dt=new Date(Date.parse(day)-(13-i)*86400000).toISOString().slice(0,10);return [dt,sum(d.Sales.filter(s=>s.date===dt),s=>s.total)]}),peak=Math.max(1,...trend.map(t=>t[1])),pt=i=>[20+i*40,144-trend[i][1]*118/peak],line=trend.map((_,i)=>pt(i).join(',')).join(' ')
 const pct=(a,b)=>b?100*a/b:0,coverage=pct(q.revenue,q.budget),mix=[['Monthly pay',q.salary,'#2079cf'],['Expenses & EMI',q.other,'#ff922c'],['Transport',q.fleet,'#05aebe']],numDay=+day.slice(-2)
 return <>{plant&&<div className="info-strip period-scope-note">After {day} · {cash(q.budget)} commitments less {cash(q.revenue)} billed. {q.gap?q.days?cash(q.target)+' per day needed.':'Month closed with a shortfall.':'Target met.'}</div>}
 <Tiles items={[[ 'Sales this month',cash(q.revenue),'Of monthly commitments',coverage],['Gross profit',cash(gross),'Margin on invoiced sales',pct(gross,q.revenue)],['Packed output',kg.toLocaleString('en-IN')+' kg','Recovery · '+runs.length+' batches',pct(kg,input)],['Daily target',q.days?cash(q.target):'Month closed',q.days+' days left · month elapsed',pct(numDay,numDay+q.days)]]}/>
 <div className="charts"><section className="card panel"><div className="panel-head"><div><h3>Daily sales</h3><p>Last 14 days · invoiced value</p></div><b className="pill">Peak {cash(peak===1&&!trend.some(t=>t[1])?0:peak)}</b></div>
 <div className="line-chart"><svg className="trend" viewBox="0 0 560 176" role="img" aria-label="Sales by day"><defs><linearGradient id="amber" x2="0" y2="1"><stop stopColor="#ff962c" stopOpacity=".38"/><stop offset="1" stopColor="#ff962c" stopOpacity=".02"/></linearGradient><linearGradient id="sales-stroke" x2="1" y2="0"><stop stopColor="#f5b353"/><stop offset="1" stopColor="#e87520"/></linearGradient></defs>{[26,65,104,144].map(y=><path key={y} d={'M10 '+y+'h540'} stroke="#e8edf4"/>)}<polygon points={'20,144 '+line+' 540,144'} fill="url(#amber)"/><polyline points={line} fill="none" stroke="url(#sales-stroke)" strokeWidth="2.6"/>{trend.map(([date,n],i)=><g key={date} className="trend-point"><circle cx={pt(i)[0]} cy={pt(i)[1]} r="5" fill="#f78c30" stroke="white" strokeWidth="2" tabIndex="0"><title>{date} · {cash(n)}</title></circle><text x={pt(i)[0]} y="165" textAnchor="middle" fill="#76869d" fontSize="11">{date.slice(-2)}</text><foreignObject x={pt(i)[0]-12} y={pt(i)[1]-12} width="24" height="24"><Hint label={date} value={cash(n)} detail="Invoiced sales"/></foreignObject></g>)}</svg></div>
 <div className="strip">Current pace <b>{cash(q.revenue/numDay)}/day</b> Projected sales <b>{cash(q.revenue/numDay*(numDay+q.days))}</b></div></section>
 <section className="card panel"><div className="panel-head"><div><h3>Monthly commitments</h3><p>Expense mix · {cash(q.gap)} still to cover</p></div></div>
 <CommitmentDonut mix={mix} total={q.budget}/></section></div>
 <div className="charts"><section className="card panel"><div className="panel-head"><h3>Mill performance</h3><span className="pill">{cash(cost)} batch cost</span></div>{[['Raw input',input,'#3679c3'],['Packed',kg,'#06adbc'],['Waste',round(input-kg),'#f69435']].map(([l,n,c],i)=><div key={l} className="metric">{l}<div><i style={{width:pct(n,input)+'%',background:`linear-gradient(90deg,${c}99,${c})`}}/></div><b>{n} kg</b><Hint label={l} value={`${n} kg`} detail={`${input?Math.round(n/input*100):0}% of raw input`}/></div>)}</section>
 <section className="card panel"><div className="panel-head"><h3>Financial snapshot</h3></div>{[['Cost of goods sold',q.revenue-gross,'Invoiced product costs'],['Outstanding now',due,'Unpaid invoice balances'],['Remaining target',q.gap,'Commitments left to cover']].map(([l,v,note])=><div className="legend" key={l}>{l}<b>{cash(v)}</b><Hint label={l} value={cash(v)} detail={note}/></div>)}</section></div>
 <div className="dashboard-grid"><section className="card panel"><div className="panel-head"><div><h3>Revenue trajectory</h3><p>Last 6 days · hover or focus bars for values</p></div><span className="pill">Live invoices</span></div><RevenueBars sales={q.sales} day={day}/></section>
 <section className="card panel"><div className="panel-head"><div><h3>Product sales mix</h3><p>Invoiced value by packed product</p></div></div><ProductMix sales={q.sales}/></section>
 <section className="card panel"><div className="panel-head"><div><h3>Customer channels</h3><p>Revenue share by customer</p></div></div><ChannelMix sales={q.sales}/></section>
 <section className="card panel"><div className="panel-head"><div><h3>Monthly target</h3><p>Invoiced sales against commitments</p></div><b className="pill">{Math.round(coverage)}%</b></div><TargetBars revenue={q.revenue} budget={q.budget}/></section></div>
 {plant&&<div className="info-strip">Targets use invoiced sales against full monthly commitments. Gross profit deducts product cost, including batch wages. Monthly salaries may overlap with wages.</div>}</>
}
const columns={
 Sales:'number:Invoice date:Date customer:Customer name:Product count:Bags total:Total paid:Received balance:Balance',
 Dispatch:'invoice:Invoice date:Date customer:Customer name:Vehicle driver:Driver shipTo:Destination kg:Weight status:Status',
 Purchase:'supplier:Supplier date:Date name:Material tons:Tonnes rate:Base₹/kg actual:Landed₹/kg total:Total status:Status',
 Quality:'name:Lot material:Material result:Result moisture:Moisture foreignMatter:Foreign_matter damaged:Damaged actor:Tester reviewer:Reviewer status:Stock_status',
 Mill:'name:Batch start:Started material:Grain kg:Input(kg) kgOut:Output(kg) waste:Waste(kg) total:Cost status:Status',
 Masters:'name:Name type:Category amount:Rate_(₹)',
 Stock:'name:Item qty:Available base:Base₹/unit cost:Cost₹/unit valuation:Value',
 Vehicles:'name:Vehicle date:Date type:Category litres:Litres distance:Km note:Description amount:Expense',
 Employees:'name:Worker job:Role phone:Phone bank:Bank amount:Monthly_pay',
 Expenses:'name:Description date:From type:Type loan:Loan until:Through amount:Amount',
 Users:'login:Username role:Role grants:Access',
 Clients:'name:Mill city:Location phone:Contact mode:Installation created:Onboarded users:Users'
}
export function Register({page,data,rows,search,S,tools,details,lots}){
 const [sort,order]=useState(['',1]),[key,dir]=sort
 const val=(r,k)=>({balance:round(r.total-r.paid),valuation:r.cost*r.qty,status:page==='Purchase'?r.received?'Received':r.kg?'Part received':'Ordered':page==='Mill'&&!r.end?'Running':r.status,grants:r.role==='Admin'?'All modules':Object.values(r.rights||{}).filter(x=>x!=='None').length+' modules'}[k]??r[k])
 const list=key?[...rows].sort((a,b)=>dir*String(val(a,key)??'').localeCompare(String(val(b,key)??''),'en',{numeric:true})):rows
 const fmt=(r,k)=>{if(page==='Masters'&&k==='amount')return r.type==='Raw'?'From purchase':cash(val(r,k)||0);const n=val(r,k);if(n==null)return '—';if(k==='status')return <span className="pill">{n}</span>;if(k==='number'||k==='invoice')return '#'+n;if(k==='start')return n.replace('T',' ');if(['total','paid','balance','rate','actual','cost','base','valuation'].includes(k)||k==='amount'&&page!=='Masters')return cash(n);return typeof n==='number'?round(n):n}
 if(!columns[page])return null
 return <><div className="card panel strip"><span>Records <b>{data.length}</b></span>
 {page==='Sales'&&<>Total billed <b>{cash(sum(data,r=>r.total))}</b>Open balance <b>{cash(sum(data,r=>r.total-r.paid))}</b></>}
 {page==='Mill'&&<>Running <b>{data.filter(r=>!r.end).length}</b>Output <b>{sum(data,r=>r.kgOut||0)} kg</b></>}
 {page==='Stock'&&<>Stock value <b>{cash(sum(data,r=>r.cost*r.qty))}</b></>}
 {page==='Purchase'&&<>Pending receipt <b>{data.filter(r=>!r.received).length}</b>Received <b>{sum(data,r=>r.kg||0)} kg</b></>}
 {page==='Quality'&&<>Tests <b>{data.length}</b>Released <b>{data.filter(r=>r.status==='Released').length}</b>Held <b>{data.filter(r=>r.status!=='Released').length}</b></>}
 {page==='Dispatch'&&<>Awaiting gate-out <b>{data.filter(r=>r.status!=='Delivered').length}</b>Delivered <b>{sum(data.filter(r=>r.status==='Delivered'),r=>r.kg)} kg</b></>}
 {page==='Employees'&&<>Monthly payroll <b>{cash(sum(data,r=>r.amount))}</b></>}
 </div><section className="card panel"><div className="panel-head"><div><h3>{page} register</h3><p>{rows.length} of {data.length} records</p></div><input type="search" className="lookup" placeholder="Search register" value={search} onChange={e=>S(e.target.value)}/></div><div className="table-wrap"><table className="data-table"><thead><tr>{columns[page].split(' ').map(col=>{let [k,l]=col.split(':');return <th key={k}><button className="sort" onClick={()=>order([k,key===k?-dir:1])}>{l.replace('_',' ')} {key===k?dir===1?'↑':'↓':''}</button></th>})}<th>Action</th></tr></thead>
 <tbody>{list.map(r=><tr key={r.id}>{columns[page].split(' ').map(c=>{let k=c.split(':')[0];return <td key={k}>{fmt(r,k)}</td>})}<td className="ops"><button className="btn sm" onClick={()=>details(r)}>View</button>{tools(r)}</td></tr>)}</tbody></table></div>{!rows.length&&<p className="empty">{search?'No matching records':'No entries yet'}</p>}</section>
 {page==='Quality'&&lots&&<section className="card panel"><div className="panel-head"><div><h3>Receipt lots</h3><p>Only Released lots can be consumed by production</p></div></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Lot</th><th>Supplier</th><th>Received</th><th>Remaining kg</th><th>Cost ₹/kg</th><th>Stock status</th></tr></thead><tbody>{lots.map(lot=><tr key={lot.id}><td>{lot.name}</td><td>{lot.supplier}</td><td>{lot.kg}</td><td>{lot.remaining}</td><td>{cash(lot.cost)}</td><td><span className="pill">{lot.status}</span></td></tr>)}</tbody></table></div></section>}</>
}
export function Drawer({f,close,company,children,submit,err,busy}){
 const ref=useRef(null)
 useEffect(()=>{let el=ref.current;el.showModal();el.querySelector('.modal-body input, .modal-body select')?.focus();return()=>el.close()},[])
 const save=!['View','Calculator','Batch price','Invoice','Directory record','Bank details','Deliver'].includes(f.action)
 return <dialog id="modalBackdrop" ref={ref} aria-labelledby="drawerTitle" onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}><form className="modal" onSubmit={submit}>
 <header className="modal-head"><span className="drawer-icon">▤</span><div><h2 id="drawerTitle">{f.action==='View'?f.record.name||f.record.login:f.action}</h2><small>{company}</small></div><button type="button" className="modal-close" aria-label="Close" onClick={close}>×</button></header>
 <div className="modal-body">{err&&<p className="form-error" role="alert">{err}</p>}<div className="fields">{children}</div></div>
 <footer className="modal-foot"><div className="actions"><button className="btn" type="button" onClick={close}>{save?'Cancel':'Close'}</button>{save&&<button className={'btn '+(f.action==='Delete master'?'danger':'primary')} disabled={busy}>{busy?(f.action==='Delete master'?'Deleting…':'Saving…'):f.action==='Delete master'?'Delete master':'Save · '+f.action}</button>}{f.action==='Deliver'&&<button className="btn primary" disabled={busy}>{busy?'Saving…':'Confirm gate-out'}</button>}</div></footer></form></dialog>
}
