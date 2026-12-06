import { parseChoice, promptFor } from "./road-case.js";

export const origin = "https://openrouter.ai";
const base = origin + "/api/v1";
const verifierKey = "anthill.compare.pkce";
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");

export async function connect() {
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  sessionStorage.setItem(verifierKey, verifier);
  const url = new URL("/auth", origin);
  url.search = new URLSearchParams({callback_url: location.origin + location.pathname,
    code_challenge: encode(new Uint8Array(hash)), code_challenge_method:"S256"});
  location.assign(url.href);
}

export async function recoverKey() {
  const url = new URL(location.href);
  if (!url.searchParams.has("code")) return null;
  const code = url.searchParams.get("code");
  url.searchParams.delete("code");
  history.replaceState(null, "", url.pathname + url.search);
  const verifier = sessionStorage.getItem(verifierKey);
  sessionStorage.removeItem(verifierKey);
  if (!verifier || !code) throw Error("Connection expired. Connect OpenRouter again.");
  const res = await fetch(base + "/auth/keys", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({code, code_verifier:verifier, code_challenge_method:"S256"}),
    signal:AbortSignal.timeout(30000)
  });
  if (!res.ok) throw Error("Authorization failed. Connect OpenRouter again.");
  const {key} = await res.json();
  if (typeof key !== "string" || !key) throw Error("OpenRouter did not return a key.");
  return key;
}

export async function observe(key, model, location, signal) {
  const prompt = promptFor(location);
  const res = await fetch(base + "/chat/completions",{
    method:"POST", signal:AbortSignal.any([signal,AbortSignal.timeout(90000)]),
    headers:{"Content-Type":"application/json",Authorization:"Bearer " + key},
    body:JSON.stringify({model, messages:[{role:"user",content:prompt}], max_tokens:256})
  });
  if (!res.ok) {
    const reasons = {401:"Reconnect your OpenRouter account.",402:"OpenRouter credits are insufficient.",
      403:"Access denied by the provider.",429:"Rate limit reached. Try again later."};
    throw Error(reasons[res.status] || "Provider returned HTTP " + res.status + ".");
  }
  const data = await res.json();
  const response = data.choices?.[0];
  if (typeof response?.message?.content !== "string" || data.error) throw Error("Provider returned no text reply.");
  const raw = response.message.content;
  return {location,prompt,requestedModel:model,returnedModel:data.model,requestId:data.id,
    finishReason:response.finish_reason,raw,choice:response.finish_reason==="stop"?parseChoice(raw):null};
}
