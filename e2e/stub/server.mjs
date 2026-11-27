// A stand-in for Supabase Auth (GoTrue) for the end-to-end tests and
// ui-check. It answers only what supabase-js and the backend call, signs its
// own tokens with a key made at start-up, and listens on loopback only.
// It is never part of the built app.

import { createServer } from "node:http";
import {
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
  verify,
} from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  PASSWORD,
  PEOPLE,
  STUB_PUBLISHABLE_KEY,
  TOO_MANY_TRIES_EMAIL,
} from "./people.mjs";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const TOKEN_LIFETIME_SECONDS = 3600;
const API_VERSION = "2024-01-01";
const AUTH_PREFIX = "/auth/v1";
const JWKS_PATH = `${AUTH_PREFIX}/.well-known/jwks.json`;
const ALLOWED_HEADERS =
  "authorization, apikey, content-type, x-client-info, x-supabase-api-version";
const MAX_BODY_BYTES = 64 * 1024;

class HttpError extends Error {
  constructor(status, errorCode, message) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
  }
}

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function createSigningKey() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  return { privateKey, publicKey, kid: randomUUID() };
}

function publicJwk(signingKey) {
  const { kty, crv, x, y } = signingKey.publicKey.export({ format: "jwk" });
  return {
    kty,
    crv,
    x,
    y,
    kid: signingKey.kid,
    alg: "ES256",
    use: "sig",
    key_ops: ["verify"],
  };
}

function signJwt(signingKey, claims) {
  const header = { alg: "ES256", typ: "JWT", kid: signingKey.kid };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  // JOSE wants the raw r||s signature, not DER.
  const signature = sign("sha256", Buffer.from(signingInput), {
    key: signingKey.privateKey,
    dsaEncoding: "ieee-p1363",
  });
  return `${signingInput}.${signature.toString("base64url")}`;
}

function readJwtClaims(signingKey, token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const isValid = verify(
    "sha256",
    Buffer.from(`${header}.${payload}`),
    { key: signingKey.publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  );
  if (!isValid) return null;
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return claims.exp > nowSeconds() ? claims : null;
}

function userObject(person, stamps) {
  return {
    id: person.id,
    aud: "authenticated",
    role: "authenticated",
    email: person.email,
    email_confirmed_at: stamps.createdAt,
    phone: "",
    confirmed_at: stamps.createdAt,
    last_sign_in_at: stamps.lastSignInAt ?? stamps.createdAt,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: stamps.createdAt,
    updated_at: stamps.lastSignInAt ?? stamps.createdAt,
    is_anonymous: false,
  };
}

// Sessions, refresh tokens and sign-in times, held in memory for one run.
function createAuthState(issuer) {
  const signingKey = createSigningKey();
  const startedAt = new Date().toISOString();
  const sessions = new Map();
  const refreshTokens = new Map();
  const lastSignIns = new Map();

  function personById(id) {
    return PEOPLE.find((person) => person.id === id);
  }

  function personByEmail(email) {
    const wanted = String(email ?? "").toLowerCase();
    return PEOPLE.find((person) => person.email === wanted);
  }

  function user(person) {
    return userObject(person, {
      createdAt: startedAt,
      lastSignInAt: lastSignIns.get(person.id),
    });
  }

  function issueRefreshToken(sessionId) {
    const refreshToken = randomBytes(24).toString("base64url");
    refreshTokens.set(refreshToken, sessionId);
    sessions.get(sessionId).refreshToken = refreshToken;
    return refreshToken;
  }

  function sessionResponse(sessionId) {
    const person = personById(sessions.get(sessionId).personId);
    const issuedAt = nowSeconds();
    const expiresAt = issuedAt + TOKEN_LIFETIME_SECONDS;
    const accessToken = signJwt(signingKey, {
      iss: issuer,
      aud: "authenticated",
      role: "authenticated",
      sub: person.id,
      email: person.email,
      phone: "",
      exp: expiresAt,
      iat: issuedAt,
      session_id: sessionId,
      is_anonymous: false,
      aal: "aal1",
      amr: [{ method: "password", timestamp: issuedAt }],
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
    });
    return {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: TOKEN_LIFETIME_SECONDS,
      expires_at: expiresAt,
      refresh_token: issueRefreshToken(sessionId),
      user: user(person),
    };
  }

  function signInWithPassword({ email, password }) {
    if (String(email ?? "").toLowerCase() === TOO_MANY_TRIES_EMAIL) {
      throw new HttpError(
        429,
        "over_request_rate_limit",
        "Request rate limit reached",
      );
    }
    const person = personByEmail(email);
    if (!person || password !== PASSWORD) {
      throw new HttpError(
        400,
        "invalid_credentials",
        "Invalid login credentials",
      );
    }
    const sessionId = randomUUID();
    sessions.set(sessionId, { personId: person.id, refreshToken: null });
    lastSignIns.set(person.id, new Date().toISOString());
    return sessionResponse(sessionId);
  }

  function refresh({ refresh_token: refreshToken }) {
    const sessionId = refreshTokens.get(refreshToken);
    if (!sessionId || !sessions.has(sessionId)) {
      throw new HttpError(
        400,
        "refresh_token_not_found",
        "Invalid Refresh Token: Refresh Token Not Found",
      );
    }
    refreshTokens.delete(refreshToken);
    return sessionResponse(sessionId);
  }

  function endSession(sessionId) {
    const session = sessions.get(sessionId);
    if (!session) return;
    refreshTokens.delete(session.refreshToken);
    sessions.delete(sessionId);
  }

  function sessionIdsToEnd(claims, scope) {
    if (scope === "local") return [claims.session_id];
    const ofThisPerson = [...sessions].filter(
      ([, session]) => session.personId === claims.sub,
    );
    const ids = ofThisPerson.map(([id]) => id);
    return scope === "others"
      ? ids.filter((id) => id !== claims.session_id)
      : ids;
  }

  function signOut(claims, scope) {
    if (!["global", "local", "others"].includes(scope)) {
      throw new HttpError(400, "validation_failed", "Unsupported logout scope");
    }
    sessionIdsToEnd(claims, scope).forEach(endSession);
  }

  // Answers like GoTrue: a token that doesn't verify is a 403 `bad_jwt`, and
  // one whose session has ended is a 403 `session_not_found`.
  function claimsFor(authorization) {
    const match = /^Bearer (.+)$/i.exec(authorization ?? "");
    if (!match) {
      throw new HttpError(
        401,
        "no_authorization",
        "This endpoint requires a valid Bearer token",
      );
    }
    const claims = readJwtClaims(signingKey, match[1]);
    if (!claims || !personById(claims.sub)) {
      throw new HttpError(
        403,
        "bad_jwt",
        "invalid JWT: unable to parse or verify signature",
      );
    }
    if (!sessions.has(claims.session_id)) {
      throw new HttpError(
        403,
        "session_not_found",
        "Session from session_id claim in JWT does not exist",
      );
    }
    return claims;
  }

  return {
    jwks: () => ({ keys: [publicJwk(signingKey)] }),
    signInWithPassword,
    refresh,
    signOut,
    claimsFor,
    userFor: (claims) => user(personById(claims.sub)),
  };
}

function corsHeaders(request) {
  const origin = request.headers.origin;
  if (!origin) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": ALLOWED_HEADERS,
    "access-control-expose-headers": "x-supabase-api-version",
    "access-control-max-age": "600",
    vary: "Origin",
  };
}

function send(response, status, body) {
  const headers = {
    "x-supabase-api-version": API_VERSION,
    "cache-control": "no-store",
  };
  if (body === undefined) {
    response.writeHead(status, headers).end();
    return;
  }
  headers["content-type"] = "application/json";
  response.writeHead(status, headers).end(JSON.stringify(body));
}

// `code` stays numeric so supabase-js reads the string code from `error_code`.
function sendError(response, error) {
  send(response, error.status, {
    code: error.status,
    error_code: error.errorCode,
    msg: error.message,
  });
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES)
      throw new HttpError(413, "request_too_large", "Request body too large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(
      400,
      "bad_json",
      "Could not parse request body as JSON",
    );
  }
}

function requireApiKey(request, publishableKey) {
  if (request.headers.apikey !== publishableKey) {
    throw new HttpError(401, "no_api_key", "Invalid API key");
  }
}

async function routeToken(request, url, state) {
  const body = await readJson(request);
  const grantType = url.searchParams.get("grant_type");
  if (grantType === "password") return state.signInWithPassword(body);
  if (grantType === "refresh_token") return state.refresh(body);
  throw new HttpError(400, "unsupported_grant_type", "Unsupported grant type");
}

async function route(request, response, { state, publishableKey }) {
  const url = new URL(request.url, "http://stand-in");
  const endpoint = `${request.method} ${url.pathname}`;
  if (endpoint === `GET ${JWKS_PATH}`) return send(response, 200, state.jwks());
  if (!url.pathname.startsWith(`${AUTH_PREFIX}/`)) {
    throw new HttpError(404, "not_found", "Not found");
  }
  requireApiKey(request, publishableKey);
  switch (endpoint) {
    case `POST ${AUTH_PREFIX}/token`:
      return send(response, 200, await routeToken(request, url, state));
    case `POST ${AUTH_PREFIX}/logout`:
      state.signOut(
        state.claimsFor(request.headers.authorization),
        url.searchParams.get("scope") ?? "global",
      );
      return send(response, 204);
    case `GET ${AUTH_PREFIX}/user`:
      return send(
        response,
        200,
        state.userFor(state.claimsFor(request.headers.authorization)),
      );
    default:
      throw new HttpError(404, "not_found", "Not found");
  }
}

function handler(context) {
  return async (request, response) => {
    for (const [name, value] of Object.entries(corsHeaders(request)))
      response.setHeader(name, value);
    if (request.method === "OPTIONS") return send(response, 204);
    try {
      await route(request, response, context);
    } catch (error) {
      if (error instanceof HttpError) return sendError(response, error);
      // Only the error's name, so no token or password reaches the log.
      console.error(`Auth stand-in: unexpected ${error?.name ?? "error"}`);
      sendError(
        response,
        new HttpError(500, "unexpected_failure", "Unexpected failure"),
      );
    }
  };
}

function urlHost(host) {
  return host.includes(":") ? `[${host}]` : host;
}

export async function startStub({ port, host = "127.0.0.1" }) {
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(`The auth stand-in listens on loopback only, not ${host}.`);
  }
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const url = `http://${urlHost(host)}:${server.address().port}`;
  const context = {
    state: createAuthState(`${url}${AUTH_PREFIX}`),
    publishableKey: process.env.STUB_PUBLISHABLE_KEY || STUB_PUBLISHABLE_KEY,
  };
  server.on("request", handler(context));
  return {
    url,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

function portFromCommandLine() {
  const { values } = parseArgs({ options: { port: { type: "string" } } });
  const port = Number(values.port ?? process.env.STUB_PORT);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("Give the stand-in a port with --port or STUB_PORT.");
  }
  return port;
}

async function main() {
  const stub = await startStub({ port: portFromCommandLine() });
  console.log(`Auth stand-in on ${stub.url}`);
  const stop = () => stub.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
