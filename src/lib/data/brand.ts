export const brand = { whatsapp:'https://wa.me/917416028537', instagram:'https://www.instagram.com/comdex.in/', website:'https://comdex.in', customMessage:"Hi COMDEX, I'm interested in a custom advertising plan for my business." }
export const customUrl = `${brand.whatsapp}?text=${encodeURIComponent(brand.customMessage)}`
export const orderSupportUrl = (orderId: string) =>
  `${brand.whatsapp}?text=${encodeURIComponent(`Hi COMDEX, I’d like help with order ${orderId}.`)}`
// Set this to the client-approved video asset when available.
export const featuredVideo: string | undefined = undefined
