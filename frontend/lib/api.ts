// src/lib/api.ts
import axios from "axios";
import { setupApiInterceptor } from './api-interceptor';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  withCredentials: true, // keep cookies if you need them for admin flows
});

// Attach token - check for employee token first (if logged in as employee), then admin token
api.interceptors.request.use((config) => {
  if (typeof window === "undefined") return config;

  // Check for employee token first (employee logged in takes priority)
  const employeeToken = localStorage.getItem("employeeToken");
  const adminToken = localStorage.getItem("token");

  // Use employee token if available (employee session), otherwise use admin token
  const token = employeeToken || adminToken;
  const rawCompanyId = localStorage.getItem("companyId") || localStorage.getItem("activeCompanyId");
  const companyId = (rawCompanyId && rawCompanyId !== "null" && rawCompanyId !== "undefined") ? rawCompanyId : null;

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  if (companyId) {
    config.headers.set('X-Company-Id', companyId);
  }

  return config;
});

// Setup global error interceptor (handles 401, error messages, etc.)
setupApiInterceptor(api);

export default api;
