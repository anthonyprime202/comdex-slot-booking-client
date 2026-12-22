export const company = {
  name: 'Meta Nexus (OPC) Pvt. Ltd.',
  location: 'Raipur, Chhattisgarh, India',
  email: 'contact@comdex.in',
  phone: '+91 7416028537',
}

interface Page {
  path: string
  title: string
  description: string
  sections: [heading: string, ...paragraphs: string[]][]
}

export const pages = {
  terms: {
    path: '/terms-and-conditions',
    title: 'Terms and Conditions',
    description: 'How COMDEX promotional bookings, WhatsApp membership, pricing and payment confirmation work.',
    sections: [
      ['Who provides the services',
        'COMDEX is a brand of Meta Nexus (OPC) Pvt. Ltd., based in Raipur, Chhattisgarh, India. These terms cover digital promotions and WhatsApp community membership purchased through comdex.in.'],
      ['Choosing a publishing schedule',
        'A weekly promotion includes four reels in the selected calendar month, on your chosen weekday at the same time. If that weekday occurs five times, you can add the fifth reel for the extra charge shown in checkout.',
        'A daily promotion includes one reel on each calendar day of the selected month at one chosen time. It covers only that time. You can combine schedules that do not overlap. For example, a daily 2 PM promotion and a weekly Tuesday 2 PM promotion cannot share the same month.',
        'Publishing times are in Indian Standard Time (IST). Adding a schedule to your cart does not reserve it. Availability is checked again during checkout.'],
      ['Creative work and approval',
        'Promotions include scripting, voice-over, editing and flyer distribution in steel industry groups. You receive a WhatsApp preview for approval before publication, with one round of changes per reel. Paid advertising is excluded. View counts are estimates and are not guaranteed.'],
      ['WhatsApp membership',
        'Lifetime access to the steel business community is optional. Membership is available on its own for a one-time payment or with a promotion. A qualifying offer may reduce the membership price to zero. Group admission is managed by COMDEX and involves a GST check.'],
      ['Prices and offers',
        'Prices are shown in Indian rupees. The cart estimates discounts based on your selections. The quote uses your GSTIN to check eligibility and existing membership. An existing membership is omitted from a combined quote and cannot be purchased again on its own for that GSTIN.',
        'Review the quoted amount, including add-ons and discounts, before paying. A promotion discount does not automatically reduce the fifth-reel charge. If pricing changes before order creation, check the updated amount before trying again.'],
      ['Payment and confirmation',
        'Razorpay processes payments. An order awaiting payment can temporarily hold your schedule until the expiry shown in checkout. A booking is confirmed only when COMDEX confirms the paid order and captured payment.',
        'If you have been debited and the payment is still pending, refresh the order status or contact us with the order reference before attempting another payment.'],
    ],
  },
  privacy: {
    path: '/privacy-policy',
    title: 'Privacy Policy',
    description: 'How COMDEX uses business details, booking information and payment records to provide its services.',
    sections: [
      ['Business information',
        'Meta Nexus (OPC) Pvt. Ltd. collects your GSTIN, firm name, WhatsApp number and email address during COMDEX checkout. You may also provide a contact person and details of the products you sell.',
        'We use these details to identify your business, prepare quotes, check membership and offer eligibility, and contact you about your order. A GSTIN lookup can return a matching firm name from our records. This does not establish official GST verification. Repeat checkout does not overwrite an existing business profile.'],
      ['Bookings and promotional material',
        'Order records include selected products, publishing schedules, add-ons, discounts, prices and payment status. We use them to allocate schedules, coordinate delivery and handle support, cancellations and refunds.',
        'We use the logo, photos, offers and feedback you provide to prepare and revise your promotion. Information included in approved reels and flyers is visible to the audiences where they are published or shared.'],
      ['Payments',
        'COMDEX sends order information and the amount to Razorpay and uses your firm name, email and WhatsApp number to prefill payment details. Payment credentials are entered in Razorpay’s checkout. COMDEX uses gateway references, payment signatures and status information to verify and reconcile payments.'],
      ['WhatsApp and other services',
        'We use WhatsApp for support, promotional previews and community access. Group participants may see your phone number, profile information and messages. Consider what you share in the group.',
        'The website loads fonts from Google Fonts. Requests to external services can include your IP address and browser information. Razorpay, WhatsApp and other linked services have their own privacy practices.'],
      ['Browser storage',
        'COMDEX uses session storage to remember the membership invitation and help recover interrupted orders. This can include checkout and order references, a cancellation token, payment progress, the firm name, membership selection and schedule details. Clearing session storage can prevent recovery or cancellation from that browser.'],
      ['Questions or corrections',
        'Contact us to ask about your information or request a correction to business details. Include enough information to identify the relevant business or order. Do not send payment credentials, passwords or one-time codes.'],
    ],
  },
  refunds: {
    path: '/cancellation-and-refund-policy',
    title: 'Cancellation and Refund Policy',
    description: 'When you can cancel a COMDEX promotion, how to request a refund and what happens if a reel is missed.',
    sections: [
      ['Before the booked month begins',
        'You can cancel a promotional booking before the start of its booked calendar month and receive a full refund for that promotion. The cutoff is the start of the month, even if the first reel is scheduled for a later date.',
        'For example, for a March booking, cancel before 1 March. If your order covers several months, identify the schedules and months you want to cancel.'],
      ['After the booked month begins',
        'Once the booked calendar month has started, cancellations and partial refunds may be negotiated with COMDEX on a case-by-case basis.'],
      ['If COMDEX misses a scheduled reel',
        'If COMDEX fails to publish a scheduled promotional reel, the default resolution is to reschedule it to a future slot that we agree on with you. There is no additional charge for rescheduling. You and COMDEX may negotiate a refund instead.'],
      ['WhatsApp membership',
        'WhatsApp community membership is non-refundable, subject to applicable law.'],
      ['How to cancel or request a refund',
        'For paid bookings, contact us by email or WhatsApp using the links below. Include your order reference, business name and the affected publishing schedule so we can identify the booking.',
        'The cancel option in checkout is for eligible unpaid orders. It releases the reservation after payment status is checked. It does not initiate a refund for a paid booking.'],
      ['Refund processing time',
        'COMDEX will process eligible or mutually agreed refunds within 7–14 calendar days from confirmation of eligibility or mutual agreement.'],
    ],
  },
  delivery: {
    path: '/shipping-and-delivery-policy',
    title: 'Shipping and Delivery Policy',
    description: 'How COMDEX delivers promotional reels, flyers and WhatsApp community membership digitally.',
    sections: [
      ['Digital delivery only',
        'COMDEX provides digital services. No physical goods are shipped, and there is no parcel or courier tracking number. Your booking confirmation and publishing schedule are the references for delivery.'],
      ['Preparing your promotion',
        'After your promotion is confirmed, we call within 24 hours for your logo, photos and offer details. We prepare the script, voice-over and edit, then send a preview on WhatsApp for approval. One round of changes is included per reel.'],
      ['Publication schedule',
        'We publish according to your confirmed schedule in Indian Standard Time (IST). Weekly schedules cover four reels on the selected weekday, plus the fifth occurrence if purchased. Daily schedules cover every calendar day in the month at the same selected time.',
        'Weekly promotions include a flyer in steel industry groups. Daily promotions include daily flyer distribution. Publication does not guarantee a particular number of views.'],
      ['Community access',
        'COMDEX coordinates WhatsApp membership digitally using the number supplied at checkout. Payment confirmation and group admission are separate steps. Contact us if you need help with the GST check or group access.'],
      ['If a reel is missed',
        'If COMDEX misses a scheduled publication, we will agree on a future slot with you at no extra charge. A refund may be negotiated instead. See the Cancellation and Refund Policy for details.'],
    ],
  },
  contact: {
    path: '/contact-us',
    title: 'Contact Us',
    description: 'Contact COMDEX in Raipur for help with promotional schedules, payments, refunds or WhatsApp membership.',
    sections: [
      ['Help with a booking',
        'For a schedule change, cancellation or missed publication, send your order reference, business name, booked month and publishing time. For a payment issue, include the payment reference if available. Never share a PIN, password or one-time code.'],
      ['Membership and business details',
        'For group access, business profile corrections or privacy questions, tell us which business your request concerns. You can also contact us before booking to discuss a promotion.'],
    ],
  },
} satisfies Record<string, Page>

export const publicPages = Object.values(pages)
