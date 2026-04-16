// src/lib/employee-api.ts
import axios from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

const employeeApi = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  withCredentials: false, // employee flows in your app use bearer tokens in header
});

// Attach employee token only (employeeToken)
employeeApi.interceptors.request.use((config) => {
  if (typeof window === "undefined") return config;
  const employeeToken = localStorage.getItem("employeeToken");
  if (employeeToken) {
    config.headers["Authorization"] = `Bearer ${employeeToken}`;
  }
  return config;
});

// Response: handle 401s for employee only
employeeApi.interceptors.response.use(
  (resp) => resp,
  (error) => {
    const status = error?.response?.status;
    if (typeof window !== "undefined" && status === 401) {
      // employee session expired -> clear employee session and let UI redirect to /employee/login
      localStorage.removeItem("employeeToken");
      localStorage.removeItem("employee");
      localStorage.removeItem("employeePermissions");
      // window.location.href = "/employee/login"; // optional: chosen page should handle this
    }
    return Promise.reject(error);
  }
);

export default employeeApi;
