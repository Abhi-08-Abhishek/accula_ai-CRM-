
export const sanitizeForJson = (obj) => {
    return JSON.parse(JSON.stringify(obj, (k, v) => {
      if (v instanceof Date) return v.toISOString();
      if (typeof v === "undefined") return null;
      if (typeof v === "function") return String(v);
      return v;
    }));
  };
  
