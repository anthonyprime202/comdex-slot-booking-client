import {days,type Promotion} from '../api/types'
import type { Discount } from '../api/types'
export const discountLabel = (rule: Discount) => rule.type === 'percentage' ? rule.value + '%' : money(rule.value)
export const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:paise%100===0?0:2,maximumFractionDigits:2}).format(paise/100)
export const monthName=(month:string)=>new Date(month+'T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'})
export const timeNames={morning:'9 AM',afternoon:'2 PM',evening:'7 PM'}
export const dailyLabel = (slot: Pick<Promotion, 'month' | 'time'>) => `${monthName(slot.month)} · ${timeNames[slot.time]} daily`
export const label=(p:Promotion)=>p.productCode==='daily_promo'?dailyLabel(p):`${monthName(p.month)} · ${p.day} · ${timeNames[p.time]}`
export const key=(p:Promotion)=>p.productCode==='daily_promo'?`${p.month}-${p.time}`:`${p.month}-${p.day}-${p.time}`
export function overlaps(a: Promotion, b: Promotion) {
    return a.month === b.month && a.time === b.time &&
        (a.productCode === 'daily_promo' || b.productCode === 'daily_promo' || a.day === b.day)
}
export function occurrences(month:string,day:string){const [y,m]=month.split('-').map(Number);let n=0;for(let d=1;d<=new Date(y,m,0).getDate();d++)if(new Date(y,m-1,d).getDay()===(days.indexOf(day as typeof days[number])+1)%7)n++;return n}
export function validGstin(value: string) {
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value)) return false

    const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    let sum = 0
    for (let index = 0; index < 14; index++) {
        const product = alphabet.indexOf(value[index]) * (index % 2 === 0 ? 1 : 2)
        sum += Math.floor(product / 36) + product % 36
    }
    return value[14] === alphabet[(36 - sum % 36) % 36]
}
