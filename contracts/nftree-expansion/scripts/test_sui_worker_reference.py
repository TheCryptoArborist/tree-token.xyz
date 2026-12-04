import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location('collector', pathlib.Path(__file__).with_name('sui-worker-reference.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def node(package, variant='Package'):
    return {'asMoveObject': {'contents': {'json': {'worker': {'worker_cap': {
        'id': 'different-cap-object', 'cap_type': {'@variant': variant, 'pos0': package}}}}}}}

class IdentityTests(unittest.TestCase):
    def test_package_identity_not_cap_object_id(self):
        n = node('package-a')
        self.assertIs(m.select([node('package-b'), n], 'package-a'), n)
    def test_missing_identity_rejected(self):
        with self.assertRaises(ValueError): m.select([node('other')], 'expected')
    def test_ambiguous_identity_rejected(self):
        with self.assertRaises(ValueError): m.select([node('same'), node('same')], 'same')
    def test_nonpackage_cap_rejected(self):
        with self.assertRaises(ValueError): m.select([node('same', 'Object')], 'same')
    def test_cap_object_id_does_not_authorize_match(self):
        with self.assertRaises(ValueError): m.select([node('package-a')], 'different-cap-object')

if __name__ == '__main__': unittest.main()
