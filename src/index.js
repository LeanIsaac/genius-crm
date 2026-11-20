const express = require('express')
const swaggerJsdoc = require('swagger-jsdoc')
const swaggerUi = require('swagger-ui-express')
const templateRoutes = require('./routes/templates')
const landingRoutes = require('./routes/landings')
const errorHandler = require('./middleware/errorHandler')

const app = express()
app.use(express.json())

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Landing CRM API',
      version: '1.0.0',
      description: 'API para creación y gestión de landing pages de campañas de marketing. Genius Agency.'
    },
    tags: [
      { name: 'Templates', description: 'Templates disponibles para crear landings' },
      { name: 'Landings', description: 'Landing pages de los clientes y los leads que captan' }
    ],
    components: {
      parameters: {
        LandingId: {
          in: 'path',
          name: 'id',
          required: true,
          schema: { type: 'integer', minimum: 1 },
          description: 'ID de la landing',
          example: 3
        },
        ClientName: {
          in: 'path',
          name: 'client',
          required: true,
          schema: { type: 'string' },
          description: 'Nombre del cliente (no distingue mayúsculas de minúsculas)',
          example: 'SuenoSimple'
        }
      },
      responses: {
        BadRequest: {
          description: 'Request inválido (parámetro o body con datos faltantes o con formato incorrecto)',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: 'name is required and must be a non-empty string' }
            }
          }
        },
        NotFound: {
          description: 'Landing no encontrada',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Error' },
              example: { error: 'Landing not found: 99' }
            }
          }
        }
      },
      schemas: {
        Template: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            name: { type: 'string', example: 'promo-event' },
            description: { type: 'string' },
            requiredFields: { type: 'array', items: { type: 'string' } },
            optionalFields: { type: 'array', items: { type: 'string' } }
          }
        },
        Landing: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            templateId: { type: 'integer', example: 1 },
            name: { type: 'string', example: 'Hot Sale 2026 - SuenoSimple' },
            client: { type: 'string', example: 'SuenoSimple' },
            status: { type: 'string', enum: ['draft', 'active', 'inactive'], example: 'active' },
            fields: {
              type: 'object',
              additionalProperties: true,
              description: 'Valores de los campos del template (clave: nombre del campo)'
            },
            leadCount: { type: 'integer', example: 3, description: 'Cantidad de leads captados por la landing' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        CreateLandingRequest: {
          type: 'object',
          required: ['templateId', 'name', 'client', 'fields'],
          properties: {
            templateId: { type: 'integer', minimum: 1, example: 1, description: 'ID del template a usar' },
            name: { type: 'string', example: 'Hot Sale 2026 - SuenoSimple', description: 'Nombre interno de la landing' },
            client: { type: 'string', example: 'SuenoSimple', description: 'Nombre del cliente' },
            fields: {
              type: 'object',
              additionalProperties: true,
              description: 'Debe incluir los requiredFields del template. Los valores pueden ser string, número, booleano o null. Los campos cuyo nombre termina en "Url" deben ser URLs http(s).'
            }
          }
        },
        Lead: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            landingId: { type: 'integer', example: 1 },
            name: { type: 'string', example: 'Maria Gomez' },
            email: { type: 'string', format: 'email', example: 'maria@gmail.com' },
            phone: { type: 'string', nullable: true, example: '1134567890' },
            message: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        CreateLeadRequest: {
          type: 'object',
          required: ['name', 'email'],
          properties: {
            name: { type: 'string', example: 'Maria Gomez' },
            email: { type: 'string', format: 'email', example: 'maria@gmail.com' },
            phone: {
              type: 'string',
              example: '1134567890',
              nullable: true,
              description: 'Opcional. Solo dígitos, espacios, +, -, ( ), entre 6 y 20 caracteres.'
            },
            message: { type: 'string', nullable: true, description: 'Opcional.' }
          }
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'Landing not found: 99' }
          }
        }
      }
    }
  },
  apis: ['./src/routes/*.js']
})

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))
app.get('/openapi.json', (req, res) => res.json(swaggerSpec))

app.use('/api/templates', templateRoutes)
app.use('/api/landings', landingRoutes)


app.use((req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`)
  err.statusCode = 404
  next(err)
})

app.use(errorHandler)

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`Landing CRM running on http://localhost:${PORT}`)
  console.log(`Swagger UI: http://localhost:${PORT}/api-docs`)
})

module.exports = app
