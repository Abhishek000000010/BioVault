import { generateAuthenticationOptions } from '@simplewebauthn/server';

async function test1() {
  try {
    const options = await generateAuthenticationOptions({
      rpID: 'localhost',
      allowCredentials: [{
        id: new Uint8Array(Buffer.from('test_cred_id', 'base64url')) as any,
      }],
      userVerification: 'required',
    });
    console.log('Uint8Array JSON:', JSON.stringify(options, null, 2));
  } catch(e: any) { console.log('UintError:', e.message); }
}

async function test2() {
  try {
    const options2 = await generateAuthenticationOptions({
      rpID: 'localhost',
      allowCredentials: [{
        id: 'test_cred_id' as any,
      }],
      userVerification: 'required',
    });
    console.log('string JSON:', JSON.stringify(options2, null, 2));
  } catch(e: any) { console.log('StrError:', e.message); }
}

test1().then(test2);
