/* eslint-disable @typescript-eslint/no-explicit-any -- the recorder accepts arbitrary Prisma arguments */
// Test helper for AUT-009 (data isolation). It replaces the Prisma client with a
// recorder: every call is stored with its arguments, and results can be set per
// "model.method". Tests then check that a route scoped its queries by user and
// that another user's records give a 404.

export type RecordedCall = { model: string; method: string; args: any };

export const calls: RecordedCall[] = [];
const results = new Map<string, unknown>();

/** Sets the result of `model.method`. A function receives the call's arguments. */
export function setResult(key: string, value: unknown) {
  results.set(key, value);
}

export function resetDb() {
  calls.length = 0;
  results.clear();
}

export function callsTo(key: string): RecordedCall[] {
  return calls.filter((c) => `${c.model}.${c.method}` === key);
}

function defaultResult(method: string, args: any) {
  switch (method) {
    case "findMany":
      return [];
    case "count":
      return 0;
    case "aggregate":
      return { _sum: { amount: null, balance: null } };
    case "findFirst":
    case "findUnique":
      return null;
    case "updateMany":
    case "deleteMany":
      return { count: 0 };
    case "create":
    case "update":
    case "upsert":
      return { id: 1, ...(args?.data ?? args?.create ?? {}) };
    default:
      return undefined;
  }
}

function modelProxy(model: string) {
  return new Proxy(
    {},
    {
      get: (_target, method) => async (args: any) => {
        const name = String(method);
        calls.push({ model, method: name, args });
        const configured = results.get(`${model}.${name}`);
        if (typeof configured === "function") return configured(args);
        return configured !== undefined ? configured : defaultResult(name, args);
      },
    },
  );
}

const models = new Map<string, unknown>();

export const prisma: any = new Proxy(
  {},
  {
    get: (_target, prop) => {
      const name = String(prop);
      if (name === "$transaction") {
        return async (arg: unknown) =>
          typeof arg === "function" ? (arg as (tx: unknown) => unknown)(prisma) : arg;
      }
      if (!models.has(name)) models.set(name, modelProxy(name));
      return models.get(name);
    },
  },
);
