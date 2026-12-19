const remembered = new Map<string, string>()

export function rememberList() {
  if (/^\/admin\/(orders|businesses|payments|bookings|discounts|activity)$/.test(location.pathname)) {
    remembered.set(location.pathname, location.pathname + location.search)
  }
}

export function listHref(collection: 'orders' | 'businesses' | 'payments' | 'discounts') {
  const path = '/admin/' + collection
  return remembered.get(path) ?? path
}

