import { validLookup } from "./personalLink.js";

// Keep only the last successful link lookup, never balances or payment details.
// It has no expiry: it stays until the client presses "Выйти" or the browser
// clears the site data.
function withStore(mode, action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("kataloff-personal", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("lookup");
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Storage blocked"));
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("lookup", mode);
        const result = action(tx.objectStore("lookup"));
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export function forgetLookup() {
  return withStore("readwrite", store => store.delete("current"));
}

export async function rememberLookup({ name, number }, signal) {
  // A non-exportable browser key avoids writing the lookup fields in clear text.
  // Scripts on this origin can still use the key. This is not authentication.
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify({ name, number }));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  if (signal.aborted) return false;
  await withStore("readwrite", store => store.put({ key, iv, ciphertext }, "current"));
  return true;
}

export async function restoreLookup() {
  const record = await withStore("readonly", store => store.get("current"));
  if (!record) return null;
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: record.iv }, record.key, record.ciphertext
  );
  const { name, number } = JSON.parse(new TextDecoder().decode(bytes));
  if (!validLookup(name, number)) return null;
  return { name, number, saved: true };
}
