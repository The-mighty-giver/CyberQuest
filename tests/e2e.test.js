const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/server');
const { db } = require('../src/db');

function buildTestJpegWithExif(commentStr) {
  const app1Str = Buffer.from(`CyberCamTest\0`, 'ascii');
  const comData = Buffer.from(commentStr, 'utf8');
  const comHdr = Buffer.alloc(4);
  comHdr.writeUInt16BE(0xfffe, 0);
  comHdr.writeUInt16BE(comData.length + 2, 2);
  const sof0 = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x64, 0x00, 0xc8, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  const eoi = Buffer.from([0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), comHdr, comData, sof0, eoi]);
}

async function runTests() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const req = async (path, opts = {}) => {
    const res = await fetch(`${baseUrl}${path}`, opts);
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  };

  try {
    console.log('1. Testing authentication, CEO/Instructor accounts, demo removal & role separation...');
    // Old demo accounts must be rejected
    const oldDemoInst = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'instructor', password: 'instructor123' }),
    });
    assert.equal(oldDemoInst.status, 401);

    const oldDemoStu = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alex_cyber', password: 'student123' }),
    });
    assert.equal(oldDemoStu.status, 401);

    // Marwa El Hady gets CEO role (not instructor)
    const marwaLogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Marwa el hady', password: 'Bottactix@2026' }),
    });
    assert.equal(marwaLogin.status, 200);
    assert.equal(marwaLogin.json.user.role, 'ceo');
    const instToken = marwaLogin.json.token;

    // Youssef Kamel & Ahmed Yasser get instructor role
    const youssefLogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Youssef Kamel', password: 'Bottactix@2026' }),
    });
    assert.equal(youssefLogin.status, 200);
    assert.equal(youssefLogin.json.user.role, 'instructor');
    const youssefToken = youssefLogin.json.token;

    const ahmedLogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Ahmed Yasser', password: 'Bottactix@2026' }),
    });
    assert.equal(ahmedLogin.status, 200);
    assert.equal(ahmedLogin.json.user.role, 'instructor');

    // Register a temporary test student account (deleted in finally)
    const testStudentName = `temp_test_student_${Date.now()}`;
    const stuReg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testStudentName, password: 'TestStudent@2026', displayName: 'Test Cadet' }),
    });
    assert.equal(stuReg.status, 201);
    const stuToken = stuReg.json.token;
    const stuId = stuReg.json.user.id;
    assert.equal(stuReg.json.user.role, 'student');

    // Student cannot call instructor/CEO endpoint
    const forbiddenRes = await req('/api/instructor/analytics', {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    console.log('2. Testing seeded challenges & forensic tools...');
    const listRes = await req('/api/challenges', {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.json.challenges.length >= 6);
    // Ensure flags are NEVER leaked to students
    for (const ch of listRes.json.challenges) {
      assert.equal(ch.flags, undefined);
      for (const obj of ch.objectives) {
        assert.equal(obj.expected_answer, undefined);
      }
    }

    const byTitle = (t) => listRes.json.challenges.find((c) => c.title.includes(t));
    const runCmd = async (chId, command) => {
      const r = await req(`/api/challenges/${chId}/terminal`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ command }),
      });
      assert.equal(r.status, 200);
      return r.json;
    };

    // Challenge 1: JPEG EXIF
    const c1 = byTitle('Hidden Photograph');
    const exif1 = await runCmd(c1.id, 'exiftool evidence.jpg');
    assert.match(exif1.stdout, /CyberCam X200/);
    assert.match(exif1.stdout, /CYBERQUEST\{hidden_metadata_found\}/);

    // Challenge 2: PCAP
    const c2 = byTitle('Midnight Packet Capture');
    const tsharkRes = await runCmd(c2.id, 'tshark -r network.pcap -z follow,tcp,stream,0');
    assert.match(tsharkRes.stdout, /CYBERQUEST\{pcap_stream_decoded\}/);
    const wsRes = await runCmd(c2.id, 'wireshark network.pcap');
    assert.equal(wsRes.uiAction.type, 'wireshark');
    assert.equal(wsRes.uiAction.packets.length, 3);
    const nmRes = await runCmd(c2.id, 'networkminer network.pcap');
    assert.match(nmRes.stdout, /vault\.cyberquest\.local/);

    // Challenge 3: PDF
    const c3 = byTitle('Suspicious PDF');
    const pdfRes = await runCmd(c3.id, 'pdfinfo suspicious.pdf');
    assert.match(pdfRes.stdout, /CYBERQUEST\{pdf_metadata_detective\}/);

    // Challenge 4: Disk Forensics
    const c4 = byTitle('Deleted USB Drive');
    const mmlsRes = await runCmd(c4.id, 'mmls usb_drive.raw');
    assert.match(mmlsRes.stdout, /DOS FAT16/);
    const flsRes = await runCmd(c4.id, 'fls -o 64 usb_drive.raw');
    assert.match(flsRes.stdout, /\*\s+3:\s+_ECRET\.TXT/);
    const icatRes = await runCmd(c4.id, 'icat -o 64 usb_drive.raw 3');
    assert.match(icatRes.stdout, /CYBERQUEST\{deleted_sector_recovered\}/);

    // Challenge 5: Logs + PNG
    const c5 = byTitle('Operation Nightwatch');
    const logRes = await runCmd(c5.id, 'analyze-logs logs/auth.log');
    assert.match(logRes.stdout, /203\.0\.113\.77/);
    const pngRes = await runCmd(c5.id, 'exiftool artifacts/beacon.png');
    assert.match(pngRes.stdout, /CYBERQUEST\{log_and_png_master\}/);

    // Challenge 6: Static EXE + Volatility
    const c6 = byTitle('Static Binary');
    const execBlock = await runCmd(c6.id, './suspect.exe');
    assert.match(execBlock.stderr, /Execution disabled/);
    const strRes = await runCmd(c6.id, 'strings suspect.exe | grep CYBERQUEST');
    assert.match(strRes.stdout, /CYBERQUEST\{static_strings_never_run_exe\}/);
    const volRes = await runCmd(c6.id, 'volatility -f capture.dmp cmdline');
    assert.match(volRes.stdout, /suspect\.exe --mode=beacon/);

    console.log('3. Testing full Instructor Create -> Upload Evidence -> Student Solve -> Verify workflow...');
    const createRes = await req('/api/instructor/challenges', {
      method: 'POST',
      headers: { Authorization: `Bearer ${instToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'E2E Custom Forensic Mission',
        description: 'Automated end-to-end test mission',
        story: 'Find the flag inside the uploaded custom JPEG.',
        instructions: 'Run exiftool or strings on evidence/photo.jpg',
        category: 'Image Forensics',
        difficulty: 'Beginner',
        challenge_type: 'file-based',
        xp_reward: 120,
        max_attempts: 3,
        is_published: true,
        flags: [
          {
            label: 'Main Flag',
            flag_value: 'CYBERQUEST{e2e_uploaded_exif_flag}',
            case_sensitive: true,
            normalize_whitespace: true,
          },
        ],
        hints: [{ title: 'Tool hint', content: 'Use strings or exiftool', xp_cost: 0 }],
      }),
    });
    assert.equal(createRes.status, 201);
    const customId = createRes.json.challenge.id;

    // Upload real custom JPEG via FormData
    const jpegBuf = buildTestJpegWithExif('Evidence Note: CYBERQUEST{e2e_uploaded_exif_flag}');
    const fd = new FormData();
    fd.append('files', new Blob([jpegBuf], { type: 'image/jpeg' }), 'raw_upload.jpg');
    fd.append('virtual_folder', '/evidence');
    fd.append('description', 'Custom uploaded camera image');
    fd.append('allow_download', 'false');

    const upRes = await req(`/api/instructor/challenges/${customId}/files`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${instToken}` },
      body: fd,
    });
    assert.equal(upRes.status, 201);
    const fileId = upRes.json.files[0].id;

    // Rename file via instructor PATCH
    const renameRes = await req(`/api/instructor/challenges/${customId}/files/${fileId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${instToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: 'custom_photo.jpg' }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal(renameRes.json.file.display_name, 'custom_photo.jpg');

    // Student verifies download is blocked when allow_download = false
    const dlBlocked = await fetch(`${baseUrl}/api/challenges/${customId}/files/${fileId}/download`, {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    assert.equal(dlBlocked.status, 403);

    // Student investigates uploaded file inside VFS terminal
    const lsOut = await runCmd(customId, 'ls -la evidence');
    assert.match(lsOut.stdout, /custom_photo\.jpg/);
    const exifOut = await runCmd(customId, 'exiftool evidence/custom_photo.jpg');
    assert.match(exifOut.stdout, /CYBERQUEST\{e2e_uploaded_exif_flag\}/);
    const strOut = await runCmd(customId, 'strings evidence/custom_photo.jpg | grep CYBERQUEST');
    assert.match(strOut.stdout, /CYBERQUEST\{e2e_uploaded_exif_flag\}/);
    const hexOut = await runCmd(customId, 'xxd -l 32 evidence/custom_photo.jpg');
    assert.match(hexOut.stdout, /ffd8/);
    const hashOut = await runCmd(customId, 'sha256sum evidence/custom_photo.jpg');
    assert.match(hashOut.stdout, /^[a-f0-9]{64}\s+evidence\/custom_photo\.jpg/m);

    // Path traversal test inside VFS (must stay inside VFS)
    const travOut = await runCmd(customId, 'cat ../../../Windows/System32/drivers/etc/hosts');
    assert.match(travOut.stderr, /No such file or directory/);

    // Student submits incorrect flag
    const wrongSub = await req(`/api/challenges/${customId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ flag: 'CYBERQUEST{wrong}' }),
    });
    assert.equal(wrongSub.status, 200);
    assert.equal(wrongSub.json.correct, false);

    // Student submits correct flag
    const rightSub = await req(`/api/challenges/${customId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ flag: '  CYBERQUEST{e2e_uploaded_exif_flag}  ' }),
    });
    assert.equal(rightSub.status, 200);
    assert.equal(rightSub.json.correct, true);
    assert.equal(rightSub.json.xpAwarded, 120);
    assert.equal(rightSub.json.challengeCompleted, true);

    // Instructor analytics reflects submission
    const analytics = await req('/api/instructor/analytics', {
      headers: { Authorization: `Bearer ${instToken}` },
    });
    assert.equal(analytics.status, 200);
    assert.ok(analytics.json.recentSubmissions.some((s) => s.challenge_title === 'E2E Custom Forensic Mission' && s.is_correct === 1));

    // Instructor (Youssef Kamel) awards +50 bonus XP to student
    const xpRes = await req(`/api/instructor/students/${stuId}/xp`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${youssefToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 50, reason: 'Great forensics work' }),
    });
    assert.equal(xpRes.status, 200);
    assert.equal(xpRes.json.student.xp, 170);

    // Student changes password and verifies login with new password
    const pwRes = await req('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'TestStudent@2026', newPassword: 'NewPassword@2026' }),
    });
    assert.equal(pwRes.status, 200);
    assert.equal(pwRes.json.success, true);

    const relogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testStudentName, password: 'NewPassword@2026' }),
    });
    assert.equal(relogin.status, 200);

    // Clean up test challenge
    const delRes = await req(`/api/instructor/challenges/${customId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${instToken}` },
    });
    assert.equal(delRes.status, 200);

    console.log('ALL TESTS PASSED SUCCESSFULLY!');
  } finally {
    db.prepare("DELETE FROM users WHERE username LIKE 'temp_test_student_%' OR username LIKE 'e2e_student_%'").run();
    db.prepare("DELETE FROM activity_logs WHERE username LIKE 'temp_test_student_%' OR username LIKE 'e2e_student_%'").run();
    server.close();
  }
}

runTests().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
