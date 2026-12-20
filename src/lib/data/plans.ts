import type { Plan } from '../types'
const included = ['Script + voice + edit', 'You approve each reel']
export const exclusions = ['Paid ads', 'Guaranteed views']
export const plans: Plan[] = [
 {id:'weekly',name:'Weekly Promotion',intro:'One reel a week on your chosen day and time.',features:['4 reels a month','Flyer in steel groups',...included],booking:'Booking opens one calendar month in advance.',note:'Add a fifth reel when your weekday occurs five times. See the current charge in checkout.'},
 {id:'daily',name:'Daily Promotion',intro:'One reel a day at the same time all month.',features:['~30 reels a month','Daily flyer in groups',...included],booking:'Booking opens two calendar months in advance.'}
]
