const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;

  constructor(baseUrl: string = API_BASE) {
    this.baseUrl = baseUrl;
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('access_token');
    }
  }

  setToken(token: string | null) {
    this.accessToken = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('access_token', token);
      } else {
        localStorage.removeItem('access_token');
      }
    }
  }

  getToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('access_token');
    }
    return this.accessToken;
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        // Try to refresh token
        const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
        if (refreshToken) {
          try {
            const refreshResponse = await fetch(`${this.baseUrl}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: refreshToken }),
            });
            const refreshData = await refreshResponse.json();
            if (refreshData.success && refreshData.data.access_token) {
              this.setToken(refreshData.data.access_token);
              // Retry original request
              headers['Authorization'] = `Bearer ${refreshData.data.access_token}`;
              const retryResponse = await fetch(url, { ...options, headers });
              const retryData = await retryResponse.json();
              if (!retryResponse.ok) {
                throw new Error(retryData.error?.message || 'Request failed');
              }
              return retryData as T;
            }
          } catch (e) {
            // Refresh failed, logout
            this.setToken(null);
          }
        }
        // Redirect to login if on client
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
      throw new Error(data.error?.message || 'Request failed');
    }

    return data;
  }

  async get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }
    return this.request<T>(url, { method: 'GET' });
  }

  async post<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const api = new ApiClient();

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'customer' | 'vendor_user' | 'vendor_admin' | 'super_admin';
  company_name?: string;
  tenant_id?: string;
}

export interface Shipment {
  id: string;
  tenant_id: string;
  customer_id: string;
  shipment_type: 'lcl_cfs' | 'fcl';
  reference_number: string;
  container_number?: string;
  bill_of_lading?: string;
  origin?: string;
  destination?: string;
  description?: string;
  weight_kg?: number;
  volume_cbm?: number;
  pieces?: number;
  vessel_name?: string;
  voyage_number?: string;
  port_of_loading?: string;
  port_of_discharge?: string;
  container_size?: string;
  seal_number?: string;
  chassis_number?: string;
  consignee_name?: string;
  notify_party?: string;
  arrival_date?: string;
  delivery_date?: string;
  lcl_status?: string;
  fcl_status?: string;
  warehouse_location?: string;
  tenant_name?: string;
  tenant_logo?: string;
}

export interface TrackingEvent {
  id: string;
  shipment_id: string;
  status: string;
  location?: string;
  event_timestamp: string;
  notes?: string;
  created_by_name?: string;
}

export interface Milestone {
  id: string;
  shipment_type: 'lcl_cfs' | 'fcl';
  milestone_key: string;
  display_name: string;
  display_order: number;
  is_terminal: boolean;
  icon?: string;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  customer_id: string;
  shipment_id?: string;
  invoice_number: string;
  amount: number;
  tax_amount?: number;
  total_amount: number;
  currency?: string;
  due_date?: string;
  paid_date?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  line_items?: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
  }>;
  tenant_name?: string;
  tenant_logo?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}