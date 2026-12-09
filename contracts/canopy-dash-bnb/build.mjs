import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

// Share the compiler and OpenZeppelin versions used by the other BSC contracts.
export const toolchain = createRequire(new URL('../bnb-one-slot/package.json', import.meta.url));
export function compileVault() {
  const compiler = toolchain('solc');
  const filename = 'CanopyDashBNB.sol';
  const source = readFileSync(new URL(filename, import.meta.url), 'utf8');
  const input = {
    language: 'Solidity', sources: {[filename]: {content:source}},
    settings: {optimizer:{enabled:true,runs:200},evmVersion:'shanghai',
      outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}},
  };
  const result = JSON.parse(compiler.compile(JSON.stringify(input), {import(path) {
    return {contents:readFileSync(toolchain.resolve(path), 'utf8')};
  }}));
  const errors = result.errors?.filter(item => item.severity === 'error') ?? [];
  if (errors.length) throw Error(errors.map(e => e.formattedMessage).join('\n'));
  return result.contracts[filename].CanopyDashBNB;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {ContractFactory, getAddress, ZeroAddress} = toolchain('ethers');
  const operator = getAddress(process.argv[2]);
  if (operator === ZeroAddress) throw Error('Provide the BNB operator address.');
  const artifact = compileVault();
  const factory = new ContractFactory(artifact.abi, artifact.evm.bytecode.object);
  const {data} = await factory.getDeployTransaction(operator);
  console.log(JSON.stringify({chainId:97, operator, value:'0', data}, null, 2));
}
