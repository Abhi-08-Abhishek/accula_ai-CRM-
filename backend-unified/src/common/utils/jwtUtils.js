import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_TTL = "8h";
const REFRESH_TTL = "7d";


export const userToken = (user) => {
  const accessToken = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      type: "user"
    },
    JWT_SECRET,
    { expiresIn: "1h" }
  )
  const refreshToken = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      type: "user"
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
  return { accessToken, refreshToken };
};


/**
 * Generate admin JWT tokens
 * @param {Object} payload - { adminId, email, role }
 * @returns {Object} { accessToken, refreshToken }
 */
export function AdminToken({ adminId, email, role }) {
  const accessToken = jwt.sign(
    { adminId, email, role, tokenType: 'admin' },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );

  const refreshToken = jwt.sign(
    { adminId, email, role, tokenType: 'admin' },
    JWT_SECRET,
    { expiresIn: REFRESH_TTL }
  );

  return { accessToken, refreshToken };
}

/**
 * Verify admin JWT token
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token payload
 * @throws {Error} If token is invalid or expired
 */

export function generateEmployeeToken({ employeeId, companyId, role }) {
  const accessToken = jwt.sign({ employeeId, companyId, role }, JWT_SECRET, { expiresIn: ACCESS_TTL });
  const refreshToken = jwt.sign({ employeeId, companyId, role }, JWT_SECRET, { expiresIn: REFRESH_TTL });
  return { accessToken, refreshToken };
}


/**
 * Generate customer portal JWT tokens
 * @param {Object} payload - { customerId, companyId, role }
 * @returns {Object} { accessToken, refreshToken }
 */
export function generatePortalToken({ customerId, companyId, role }) {
  const accessToken = jwt.sign(
    { customerId, companyId, role, tokenType: 'customer_portal' },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );

  const refreshToken = jwt.sign(
    { customerId, companyId, role, tokenType: 'customer_portal' },
    JWT_SECRET,
    { expiresIn: REFRESH_TTL }
  );

  return { accessToken, refreshToken };
}


/**
 * Generate vendor portal JWT tokens
 * @param {Object} payload - { vendorId, companyId, role }
 * @returns {Object} { accessToken, refreshToken }
 */
export function generateVendorPortalToken({ vendorId, companyId, role }) {
  const accessToken = jwt.sign(
    { vendorId, companyId, role, tokenType: 'vendor_portal' },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );

  const refreshToken = jwt.sign(
    { vendorId, companyId, role, tokenType: 'vendor_portal' },
    JWT_SECRET,
    { expiresIn: REFRESH_TTL }
  );

  return { accessToken, refreshToken };
}





export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
};



