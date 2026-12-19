import {days,type Promotion} from '../api/types'
export const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:paise%100===0?0:2,maximumFractionDigits:2}).format(paise/100)
export const monthName=(month:string)=>new Date(month+'T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'})
export const timeNames={morning:'9 AM',afternoon:'2 PM',evening:'7 PM'}
export const label=(p:Promotion)=>p.productCode==='daily_promo'?`Daily promotion · ${monthName(p.month)}`:`${monthName(p.month)} · ${p.day} · ${timeNames[p.time]}`
export const key=(p:Promotion)=>p.productCode==='daily_promo'?p.month:`${p.month}-${p.day}-${p.time}`
export function occurrences(month:string,day:string){const [y,m]=month.split('-').map(Number);let n=0;for(let d=1;d<=new Date(y,m,0).getDate();d++)if(new Date(y,m-1,d).getDay()===(days.indexOf(day as typeof days[number])+1)%7)n++;return n}
export function validGstin(value:string){return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value)}
