import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('public preview contains no structured discount notes or codes',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../tests/fixtures/catalog-resources-preview.json',import.meta.url),'utf8'));
 for(const book of catalog.resources){
  assert.ok(!Object.hasOwn(book,'discount'));
  assert.ok(!Object.hasOwn(book,'discountCode'));
  if(book.memberOnly)assert.equal(book.links.length,0);
 }
});
