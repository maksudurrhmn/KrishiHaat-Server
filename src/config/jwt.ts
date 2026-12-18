import { createRemoteJWKSet } from "jose";

import { env } from "./env.js";

const authBaseUrl = env.BETTER_AUTH_URL.replace(/\/+$/, "");

export const JWKS = createRemoteJWKSet(new URL(`${authBaseUrl}/api/auth/jwks`));

export const verifyJwt = async (token: string) => {
  return await import("jose").then(({ jwtVerify }) =>
    jwtVerify(token, JWKS, {
      issuer: authBaseUrl,
      audience: authBaseUrl,
      algorithms: ["EdDSA"],
    }),
  );
};
