interface MlKem768Api {
  keygen(seed?: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array };
  encapsulate(publicKey: Uint8Array): { cipherText: Uint8Array; sharedSecret: Uint8Array };
  decapsulate(cipherText: Uint8Array, secretKey: Uint8Array): Uint8Array;
}

interface MlKemModule {
  ml_kem768: MlKem768Api;
}

const loadMlKem = async (): Promise<MlKem768Api> => {
  const mod = (await import('@noble/post-quantum/ml-kem')) as unknown as MlKemModule;
  return mod.ml_kem768;
};

export const kyberKeygen = async (seed?: Uint8Array): Promise<{ publicKey: Uint8Array; secretKey: Uint8Array }> => {
  const mlKem = await loadMlKem();
  return mlKem.keygen(seed);
};

export const kyberEncapsulate = async (
  publicKey: Uint8Array
): Promise<{ cipherText: Uint8Array; sharedSecret: Uint8Array }> => {
  const mlKem = await loadMlKem();
  return mlKem.encapsulate(publicKey);
};

export const kyberDecapsulate = async (cipherText: Uint8Array, secretKey: Uint8Array): Promise<Uint8Array> => {
  const mlKem = await loadMlKem();
  return mlKem.decapsulate(cipherText, secretKey);
};
