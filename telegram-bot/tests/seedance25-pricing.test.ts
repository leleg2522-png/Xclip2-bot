import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { POSBOT_SEEDANCE25_PRICE } from '../src/posbot-seedance25';
import { VENICE_SEEDANCE25_PRICE } from '../src/venice-seedance25';
import { seedance25P2WeekendPromoStatus, seedance25P2WeekendPromoPrice } from '../src/seedance25-weekend-promo';
import { newtakeModel } from '../src/newtake-video';

async function main() {
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  let prices: ts.ObjectLiteralExpression | undefined;
  for (const statement of ast.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      let initializer = declaration.initializer;
      if (initializer && ts.isAsExpression(initializer)) initializer = initializer.expression;
      if (declaration.name.getText(ast) === 'MODEL_PRICES' && initializer
        && ts.isObjectLiteralExpression(initializer)) prices = initializer;
    }
  }
  assert.ok(prices);
  function price(key: string): number {
    const property = prices!.properties.find(p => p.name?.getText(ast) === key);
    assert.ok(property && ts.isPropertyAssignment(property), `Missing actual tariff ${key}`);
    const value = property.initializer;
    if (ts.isNumericLiteral(value)) return Number(value.text);
    if (value.getText(ast) === 'POSBOT_SEEDANCE25_PRICE') return POSBOT_SEEDANCE25_PRICE;
    if (value.getText(ast) === 'VENICE_SEEDANCE25_PRICE') return VENICE_SEEDANCE25_PRICE;
    throw Error(`Unexpected tariff expression for ${key}`);
  }
  for (const key of ['picsart_seedance_25', 'seedance25_p2', 'posbot_seedance25']) {
    assert.equal(price(key), 20000, `${key}: every P1/P2/P3 30-second package costs Rp20.000`);
  }
  assert.equal(price('seedance25_p3_i2v'), 8500, 'P3 I2V on Mage costs Rp8.500');
  assert.equal(price('oneover_seedance25_primary'), 10000, 'the public OneOver primary package costs Rp10.000');
  assert.equal(price('picsart_seedance_25_flash'), 6000);
  assert.equal(price('seedance25_flash_p2_15'), 5000);
  assert.equal(price('seedance25_flash_p2_30'), 9000);
  assert.equal(newtakeModel('flash').price, 20000);
  assert.equal(newtakeModel('magi').price, 4000);
  const expiredPromo = await seedance25P2WeekendPromoStatus({
    query: async () => { throw Error('Expired promotion must not access eligibility data'); },
  } as any, 1, new Date('2026-12-01T00:00:00+07:00'));
  assert.deepEqual(expiredPromo, { active: false, eligible: false });
  assert.equal(seedance25P2WeekendPromoPrice('seedance25_p2', price('seedance25_p2'), expiredPromo), 20000);
  console.log('Actual Seedance tariffs passed: P3 I2V Rp8.500; other checked 30-second Seedance packages and Flash/MAGI tariffs remain unchanged.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
