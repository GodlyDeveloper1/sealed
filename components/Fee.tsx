'use client';
import { factoryAbi } from '@/lib/abi';
import { client, FACTORY } from '@/lib/chain';
import { okb } from '@/lib/read';
import { usePoll } from './ui';
export default function Fee() {
  const { data } = usePoll(async () => (FACTORY ? client.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'launchFee' }) : 0n), [], 60000);
  return <>{data ? `${okb(data, 6)} OKB` : 'Set at deploy'}</>;
}
