export type UserRole = 'customer' | 'agent' | 'admin';

export type ListingIntent = 'buy' | 'rent';

export type PropertyType =
  | 'Apartment'
  | 'Villa'
  | 'Penthouse'
  | 'Row House'
  | 'Plot'
  | 'Studio';

export type PossessionStatus =
  | 'Ready to Move'
  | 'Under Construction'
  | 'New Launch';

export type ListingStatus = 'Active' | 'Sold' | 'Unavailable' | 'Draft';

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Visit Scheduled'
  | 'Negotiation'
  | 'Converted'
  | 'Closed';

export type EnquirySource =
  | 'property_enquiry'
  | 'visit_request'
  | 'seller_submission'
  | 'general_contact';

export type VisitStatus = 'Scheduled' | 'Rescheduled' | 'Completed' | 'Cancelled';

export type SellerSubmissionStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Converted';

export interface PublicUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  city: string;
  role: UserRole;
  agentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccount {
  id: string;
  username: string;
  displayName: string;
  active: boolean;
  isPrimary: boolean;
  assignedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Property {
  id: string;
  title: string;
  projectName: string;
  listingIntent: ListingIntent;
  propertyType: PropertyType;
  city: string;
  locality: string;
  address: string;
  price: number;
  bhk: number;
  bathrooms: number;
  carpetArea: number;
  builtUpArea: number;
  floorInfo: string;
  parkingDetails: string;
  possessionStatus: PossessionStatus;
  listingStatus: ListingStatus;
  featured: boolean;
  description: string;
  amenities: string[];
  images: string[];
  coordinates: {
    lat: number;
    lng: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface EnquiryNote {
  id: string;
  text: string;
  authorName: string;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  customerId?: string;
  fullName: string;
  phone: string;
  email: string;
  propertyId?: string;
  propertyTitle?: string;
  source: EnquirySource;
  preferredDate?: string;
  preferredTime?: string;
  requirements?: string;
  status: EnquiryStatus;
  assignedAgentId?: string;
  assignedAgentEmail?: string;
  notes: EnquiryNote[];
  followUpDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Visit {
  id: string;
  enquiryId: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  propertyId: string;
  propertyTitle: string;
  propertyLocation: string;
  preferredDate: string;
  preferredTime: string;
  assignedAgentId?: string;
  assignedAgentEmail?: string;
  status: VisitStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerSubmission {
  id: string;
  userId?: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  locality: string;
  address: string;
  propertyType: PropertyType;
  bhk: number;
  propertySize: number;
  expectedPrice: number;
  description: string;
  images: string[];
  status: SellerSubmissionStatus;
  convertedPropertyId?: string;
  linkedEnquiryId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Agent {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  cities: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Favourite {
  id: string;
  userId: string;
  propertyId: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdAt: string;
}
