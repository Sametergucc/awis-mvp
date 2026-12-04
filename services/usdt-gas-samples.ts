import type { GasSample } from './usdt-gas.ts';
import type { PoolId } from './usdt-yield.ts';

// Successful direct native-USDT transactions on Avalanche C-Chain (43114).
export const gasSamples: Partial<Record<PoolId, readonly [GasSample, GasSample, GasSample]>> = {
  aave: [
    { operation:'İzin', block:102225711n, observed:1796420568n, units:53944n,
      hash:'0x71b6bdc503524e5de0f02382e98535da4bf6e5b6367bf92b2c4562923ae02412' },
    { operation:'Yatırma', block:102225738n, observed:1796420590n, units:258091n,
      hash:'0x0ac8202a459f0baf6bfb636af819d1af4c836de678de2e54885049821e6f02c4' },
    { operation:'Çekim', block:102222639n, observed:1796417991n, units:206115n,
      hash:'0x0d83b1d8d86ea120373adf3bb21815d5856f302d6c2c8d5003bafceaeef54c98' }
  ],
  benqi: [
    { operation:'İzin', block:102226301n, observed:1796421062n, units:36508n,
      hash:'0x19b8f034938cd1fd8495700a056c8d69e6d407244d2027eed4d432152cca5476' },
    { operation:'Yatırma', block:102213597n, observed:1796410353n, units:217986n,
      hash:'0x5ad2f12a3007ad05d8e0f75ff0d9f041ba15b16ba495a70df2b3108f88296f20' },
    { operation:'Çekim', block:102226680n, observed:1796421381n, units:499081n,
      hash:'0x3f5054c658a66c6c75e2a54e2904825ae01c82858d680839e496b263b743a32c' }
  ]
};
