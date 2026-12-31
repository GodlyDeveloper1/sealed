// Post-quantum keys. Everything here runs in the creator's browser; nothing is sent anywhere.
import * as ml from 'xlayer-pqc/ml-dsa';
import * as slh from 'xlayer-pqc/slh-dsa';
import { bytesToHex, encodeAbiParameters, hexToBytes, keccak256, toHex, type Address, type Hex } from 'viem';
import { xlayer } from './chain';

export type Scheme = 'ML-DSA-65' | 'SLH-DSA-SHA2-128s';
export type Key = { scheme: Scheme; seed: Uint8Array; publicKey: Hex };
const LIB = { 'ML-DSA-65': ml, 'SLH-DSA-SHA2-128s': slh } as Record<Scheme, any>;

export function makeKey(scheme: Scheme): Key {
  const seed = crypto.getRandomValues(new Uint8Array(scheme === 'ML-DSA-65' ? 32 : 48));
  return fromSeed(scheme, seed);
}
const fromSeed = (scheme: Scheme, seed: Uint8Array): Key => ({ scheme, seed, publicKey: bytesToHex(LIB[scheme].keygenFromSeed(seed).publicKey) });

export function sign(key: Key, digest: Hex): Hex {
  const lib = LIB[key.scheme], { secretKey, publicKey } = lib.keygenFromSeed(key.seed), msg = hexToBytes(digest);
  const sig = lib.sign(secretKey, msg);
  secretKey.fill(0);
  if (!lib.verify(publicKey, msg, sig)) throw new Error('Signature self-check failed');
  return bytesToHex(sig);
}

// ---- encrypted key file: PBKDF2-SHA256 (600k rounds) + AES-256-GCM
const ROUNDS = 600_000;
const b = (u: Uint8Array) => u as unknown as BufferSource;
async function aes(password: string, salt: Uint8Array, rounds: number) {
  const base = await crypto.subtle.importKey('raw', b(new TextEncoder().encode(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b(salt), iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function lockKey(key: Key, password: string, label: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: b(iv) }, await aes(password, salt, ROUNDS), b(key.seed)));
  return JSON.stringify({ app: 'sealed', v: 1, label, scheme: key.scheme, rounds: ROUNDS, salt: toHex(salt), iv: toHex(iv), box: toHex(box), publicKeyHash: keccak256(key.publicKey) }, null, 2);
}
export async function openKey(text: string, password: string): Promise<Key> {
  let f: any;
  try { f = JSON.parse(text); } catch { throw new Error('That is not a Sealed key file.'); }
  if (f.app !== 'sealed' || !LIB[f.scheme as Scheme] || !(f.rounds <= 5_000_000)) throw new Error('That is not a Sealed key file.');
  let seed: Uint8Array;
  try {
    seed = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(hexToBytes(f.iv)) }, await aes(password, hexToBytes(f.salt), f.rounds), b(hexToBytes(f.box))));
  } catch { throw new Error('Wrong password for this key file.'); }
  const key = fromSeed(f.scheme, seed);
  if (keccak256(key.publicKey) !== f.publicKeyHash) throw new Error('This key file is damaged.');
  return key;
}
export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- messages, rebuilt locally so an RPC server can never choose what the key signs
const text = (s: string) => keccak256(toHex(s));
const VAULT = text('Sealed.SealVault.v1'), FACT = text('Sealed.SealedFactory.v1');
const T = (types: string[]) => types.map((type) => ({ type }));
const hash = (types: string[], values: any[]) => keccak256(encodeAbiParameters(T(types) as any, values as any));
const chainId = () => BigInt(xlayer.id);
export const queueDigest = (vault: Address, nonce: bigint, kind: number, to: Address, value: bigint) =>
  hash(['bytes32', 'string', 'uint256', 'address', 'uint256', 'uint8', 'address', 'uint256'], [VAULT, 'queue', chainId(), vault, nonce, kind, to, value]);
export const executeDigest = (vault: Address, nonce: bigint, a: { id: number; kind: number; to: Address; value: string }) =>
  hash(['bytes32', 'string', 'uint256', 'address', 'uint256', 'uint256', 'uint8', 'address', 'uint256'], [VAULT, 'execute', chainId(), vault, nonce, BigInt(a.id), a.kind, a.to, BigInt(a.value)]);
export const cancelDigest = (vault: Address, nonce: bigint, id: number) =>
  hash(['bytes32', 'string', 'uint256', 'address', 'uint256', 'uint256'], [VAULT, 'cancel', chainId(), vault, nonce, BigInt(id)]);
export const acceptDigest = (vault: Address, nonce: bigint, next: Hex) =>
  hash(['bytes32', 'string', 'uint256', 'address', 'uint256', 'bytes32'], [VAULT, 'acceptKey', chainId(), vault, nonce, next]);

export type Params = { name: string; symbol: string; uri: string; devBps: bigint; delay: number; recoveryKey: Hex; minFirstBuy: bigint };
const PARAMS = { type: 'tuple', components: [['name', 'string'], ['symbol', 'string'], ['uri', 'string'], ['devBps', 'uint256'], ['delay', 'uint40'], ['recoveryKey', 'bytes'], ['minFirstBuy', 'uint256']].map(([name, type]) => ({ name, type })) };
export const launchDigest = (factory: Address, creator: Address, nonce: bigint, p: Params) =>
  keccak256(encodeAbiParameters([...T(['bytes32', 'uint256', 'address', 'address', 'uint256']), PARAMS] as any, [FACT, chainId(), factory, creator, nonce, p] as any));
