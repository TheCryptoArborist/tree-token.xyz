"""Read-only Sui worker discovery; no transaction construction or submission."""
import base64
import datetime
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
C = json.loads((ROOT / 'contracts/nftree-generation/scripts/configuration-identities.json').read_text())
records = []

def query(q):
    raw = subprocess.run(['curl', '--max-time', '30', '-fsSL', C['graphql'],
        '-H', 'content-type: application/json', '--data-binary', json.dumps({'query': q})],
        check=True, capture_output=True, text=True).stdout
    result = json.loads(raw)
    if result.get('errors') or result.get('data', {}).get('chainIdentifier') != C['chain']:
        raise ValueError('GraphQL failure or wrong chain: ' + str(result.get('errors')))
    records.append({'query': q, 'response': result})
    return result['data']

def read(body):
    return query('{chainIdentifier checkpoint{sequenceNumber timestamp} ' + body + '}')

def worker_json(node):
    return node['asMoveObject']['contents']['json']

def select(nodes, package):
    found = [n for n in nodes if worker_json(n)['worker']['worker_cap']['cap_type'] ==
             {'@variant': 'Package', 'pos0': package}]
    if len(found) != 1:
        raise ValueError('Worker identity must resolve uniquely: ' + package)
    return found[0]

def discover(package, module, struct):
    p = read(f'object(address:"{package}"){{asMovePackage{{modules{{nodes{{name disassembly}}}}}}}}')
    disassembly = '\n'.join(m['disassembly'] for m in p['object']['asMovePackage']['modules']['nodes'])
    match = re.search(r'use ([0-9a-f]{64})::' + module + r';', disassembly)
    if not match:
        raise ValueError('Missing worker implementation dependency')
    typename = '0x' + match[1] + '::' + module + '::' + struct
    data = read('objects(first:50,filter:{type:"' + typename + '"}){pageInfo{hasNextPage} nodes{address version asMoveObject{contents{json}}}}')
    if data['objects']['pageInfo']['hasNextPage']:
        raise ValueError('Discovery exceeds page limit; must paginate before claiming completeness')
    return data['objects']['nodes']

def main(output):
    dvns = discover(C['dvns'][0], 'dvn', 'DVN')
    executors = discover(C['executor'], 'executor_worker', 'Executor')
    selected = [(p, select(dvns, p)) for p in C['dvns']] + [(C['executor'], select(executors, C['executor']))]
    key = base64.b64encode((30102).to_bytes(4, 'little')).decode()
    parts = []
    for i, (package, node) in enumerate(selected):
        table = worker_json(node)['dst_configs']['id']
        parts.append(f'w{i}:object(address:"{node["address"]}"){{address version owner{{__typename}} asMoveObject{{contents{{json}}}}}}')
        parts.append(f'd{i}:address(address:"{table}"){{dynamicField(name:{{type:"u32",bcs:"{key}"}}){{value{{... on MoveValue{{json}}}}}}}}')
    state = read(' '.join(parts))
    summaries = []
    for i, (package, old) in enumerate(selected):
        node = state['w'+str(i)]
        select([node], package)
        value = worker_json(node)
        if value['dst_configs']['id'] != worker_json(old)['dst_configs']['id']:
            raise ValueError('Destination table changed during discovery')
        destination = state['d'+str(i)]['dynamicField']['value']['json']
        worker = value['worker']
        signers = value.get('multisig', {}).get('signers', {}).get('contents', [])
        quorum = int(value.get('multisig', {}).get('quorum', 0))
        if i < 3 and not 0 < quorum <= len(set(signers)):
            raise ValueError('Invalid signer quorum')
        summaries.append({'package': package, 'object': node['address'], 'version': node['version'],
            'owner': node['owner'], 'paused': worker['paused'], 'allowlist': worker['allowlist'],
            'denylist': worker['denylist'], 'messageLibraries': worker['message_libs'],
            'feeLibrary': worker['worker_fee_lib'], 'priceFeed': worker['price_feed'],
            'activeAdmins': worker['admin_registry']['active_admins']['contents'],
            'signerCount': len(signers) if i < 3 else None, 'quorum': quorum if i < 3 else None,
            'destinationEid': 30102, 'destination': destination})
    result = {'schema': 1, 'capturedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'policyApproved': False, 'livenessVerified': False, 'transactionsSubmitted': False,
        'source': C['graphql'], 'checkpoint': state['checkpoint'], 'workers': summaries,
        'observations': records}
    Path(output).write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'checkpoint': state['checkpoint'], 'workers': summaries}, indent=2))

if __name__ == '__main__':
    main(sys.argv[1])
