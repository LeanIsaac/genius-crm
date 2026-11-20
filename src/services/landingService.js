const db = require('../data/db')
const templateService = require('./templateService')

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_REGEX = /^[0-9+()\s-]{6,20}$/


function httpError(statusCode, message) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isBlank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
}

function requireString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw httpError(400, `${name} is required and must be a non-empty string`)
  }
  return value.trim()
}

function parseId(value, name = 'id') {
  const str = String(value)
  if (!/^[1-9]\d*$/.test(str)) {
    throw httpError(400, `${name} must be a positive integer`)
  }
  return Number(str)
}

function isHttpUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]))
}

function countLeads(landingId) {
  return db.leads.filter(l => l.landingId === landingId).length
}

function withLeadCount(landing) {
  return { ...landing, leadCount: countLeads(landing.id) }
}

// Devuelve la landing tal cual está en db (sin leadCount). Uso interno.
function findLanding(id) {
  const landingId = parseId(id)
  const landing = db.landings.find(l => l.id === landingId)
  if (!landing) {
    throw httpError(404, `Landing not found: ${id}`)
  }
  return landing
}

function getAllLandings() {
  return db.landings.map(withLeadCount)
}

function getLandingById(id) {
  return withLeadCount(findLanding(id))
}

function getLandingsByClient(client) {
  const name = requireString(client, 'client').toLowerCase()
  return db.landings
    .filter(l => typeof l.client === 'string' && l.client.toLowerCase() === name)
    .map(withLeadCount)
}

function createLanding(data) {
  if (!isPlainObject(data)) {
    throw httpError(400, 'Request body must be a JSON object')
  }

  const templateId = parseId(data.templateId, 'templateId')
  const name = requireString(data.name, 'name')
  const client = requireString(data.client, 'client')

  if (!isPlainObject(data.fields)) {
    throw httpError(400, 'fields is required and must be an object')
  }
  const fields = { ...data.fields }

  const template = templateService.getTemplateById(templateId)

  const missing = (template.requiredFields || []).filter(key => isBlank(fields[key]))
  if (missing.length > 0) {
    throw httpError(400, `Missing required fields: ${missing.join(', ')}`)
  }

  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
      throw httpError(400, `Field "${key}" must be a string, number, boolean or null`)
    }
    if (key.endsWith('Url') && !isBlank(value) && !(typeof value === 'string' && isHttpUrl(value))) {
      throw httpError(400, `Field "${key}" must be a valid http(s) URL`)
    }
  }

  const landing = {
    id: db.nextLandingId++,
    templateId: template.id,
    name,
    client,
    status: 'draft',
    fields,
    createdAt: new Date().toISOString()
  }

  db.landings.push(landing)
  return withLeadCount(landing)
}

function getLandingPreview(id) {
  const landing = findLanding(id)
  const template = templateService.getTemplateById(landing.templateId)
  const fields = landing.fields || {}

  return template.html.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      const value = fields[key]
      return value === null || value === undefined ? '' : escapeHtml(value)
    }
    if (key === 'clientName') {
      return escapeHtml(landing.client || '')
    }
    return ''
  })
}


function getLeadsByLanding(landingId) {
  const landing = findLanding(landingId)
  return db.leads.filter(l => l.landingId === landing.id)
}

function getLeadsByClient(client) {
  const landingIds = new Set(getLandingsByClient(client).map(l => l.id))
  return db.leads.filter(l => landingIds.has(l.landingId))
}

function createLead(landingId, data) {
  const landing = findLanding(landingId)

  if (!isPlainObject(data)) {
    throw httpError(400, 'Request body must be a JSON object')
  }

  const name = requireString(data.name, 'name')

  const email = requireString(data.email, 'email')
  if (!EMAIL_REGEX.test(email)) {
    throw httpError(400, 'email must be a valid email address')
  }

  let phone = null
  if (!isBlank(data.phone)) {
    if (typeof data.phone !== 'string') {
      throw httpError(400, 'phone must be a string')
    }
    phone = data.phone.trim()
    if (!PHONE_REGEX.test(phone)) {
      throw httpError(400, 'phone must contain only digits, spaces, +, -, ( ) and be 6 to 20 characters long')
    }
  }

  let message = null
  if (!isBlank(data.message)) {
    if (typeof data.message !== 'string') {
      throw httpError(400, 'message must be a string')
    }
    message = data.message.trim()
  }

  const lead = {
    id: db.nextLeadId++,
    landingId: landing.id,
    name,
    email,
    phone,
    message,
    createdAt: new Date().toISOString()
  }

  db.leads.push(lead)
  return lead
}

module.exports = {
  getAllLandings,
  getLandingById,
  getLandingsByClient,
  createLanding,
  getLandingPreview,
  getLeadsByLanding,
  getLeadsByClient,
  createLead
}
