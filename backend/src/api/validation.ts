import Joi from 'joi';

// Chat request validation
export const chatRequestSchema = Joi.object({
  message: Joi.string().trim().min(1).max(2000).required().messages({
    'string.empty': 'Message cannot be empty',
    'string.min': 'Message must be at least 1 character long',
    'string.max': 'Message cannot exceed 2000 characters',
    'any.required': 'Message is required',
  }),
  conversationId: Joi.string().uuid().optional().messages({
    'string.guid': 'Conversation ID must be a valid UUID',
  }),
  userId: Joi.string().trim().min(1).max(100).optional().messages({
    'string.empty': 'User ID cannot be empty',
    'string.max': 'User ID cannot exceed 100 characters',
  }),
});

// Conversation query validation
export const conversationQuerySchema = Joi.object({
  userId: Joi.string().trim().min(1).max(100).optional(),
  limit: Joi.number().integer().min(1).max(50).optional().default(10),
});

// Search request validation
export const searchRequestSchema = Joi.object({
  query: Joi.string().trim().min(1).max(1000).required().messages({
    'string.empty': 'Search query cannot be empty',
    'string.min': 'Search query must be at least 1 character long',
    'string.max': 'Search query cannot exceed 1000 characters',
    'any.required': 'Search query is required',
  }),
  limit: Joi.number().integer().min(1).max(20).optional().default(5),
});

// UUID validation for params
export const uuidParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'ID must be a valid UUID',
    'any.required': 'ID is required',
  }),
});

// Generic middleware for request validation
export const validateRequest = (schema: Joi.ObjectSchema) => {
  return (req: any, res: any, next: any) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const errorMessage = error.details.map((detail) => detail.message).join(', ');
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: errorMessage,
      });
    }
    
    next();
  };
};

// Middleware for param validation
export const validateParams = (schema: Joi.ObjectSchema) => {
  return (req: any, res: any, next: any) => {
    const { error } = schema.validate(req.params, { abortEarly: false });
    
    if (error) {
      const errorMessage = error.details.map((detail) => detail.message).join(', ');
      return res.status(400).json({
        success: false,
        error: 'Invalid parameter',
        details: errorMessage,
      });
    }
    
    next();
  };
};

// Middleware for query validation
export const validateQuery = (schema: Joi.ObjectSchema) => {
  return (req: any, res: any, next: any) => {
    const { error, value } = schema.validate(req.query, { abortEarly: false });
    
    if (error) {
      const errorMessage = error.details.map((detail) => detail.message).join(', ');
      return res.status(400).json({
        success: false,
        error: 'Invalid query parameters',
        details: errorMessage,
      });
    }
    
    req.query = value; // Use validated and transformed values
    next();
  };
};
