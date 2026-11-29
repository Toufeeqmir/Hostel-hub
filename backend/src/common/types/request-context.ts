import type { Request } from 'express';

export interface OrganizationRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
  organization: {
    id: string;
    role: string;
  };
}

export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}
