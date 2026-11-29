import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

globalThis.document = {
  createElement: () => {
    const el = {
      parentNode: null,
      appendChild() {},
      firstChild: null,
      data: '',
      style: {},
      setAttribute() {},
      focus() {},
      select() {},
    }
    el.firstChild = el
    return el
  },
  head: { appendChild() {} },
  body: {
    appendChild() {},
    removeChild() {},
  },
  querySelector: () => null,
  execCommand: () => true,
}

globalThis.window = {
  location: {
    origin: 'http://localhost:3000',
    pathname: '/admin/vouchers',
    href: 'http://localhost:3000/admin/vouchers',
  },
  navigator: { onLine: true },
  localStorage: {
    _data: {},
    getItem(k) { return this._data[k] || null },
    setItem(k, v) { this._data[k] = String(v) },
    removeItem(k) { delete this._data[k] },
    clear() { this._data = {} },
  },
  sessionStorage: {
    _data: {},
    getItem(k) { return this._data[k] || null },
    setItem(k, v) { this._data[k] = String(v) },
    removeItem(k) { delete this._data[k] },
    clear() { this._data = {} },
  },
}

const {
  normalizeMemberGender,
  extractMemberHealthNote,
  mapMemberApiToForm,
  buildMemberSubmitPayload,
} = await import('./src/pages/members/memberHelpers.js')
const {
  getActiveVouchers,
  formatVoucherDiscountLabel,
  formatVoucherMinOrderLabel,
  formatVoucherSummary,
} = await import('./src/services/voucherService.js')
const { copyToClipboard } = await import('./src/utils/clipboard.js')
const { FORBIDDEN_ACCESS_MESSAGE } = await import('./src/utils/constants.js')
const { default: axiosClient, registerNavigateHandler } = await import('./src/api/axiosClient.js')
const { useAuthStore } = await import('./src/store/useAuthStore.js')

console.log('--- STARTING UC05 / UC06 / UC07 / RBAC / VOUCHER COPY TESTS ---')

// 1. UC06 Member field binding tests
{
  assert.equal(normalizeMemberGender('Nam'), 'Nam')
  assert.equal(normalizeMemberGender('FEMALE'), 'Nữ')
  assert.equal(normalizeMemberGender('other'), 'Khác')
  assert.equal(normalizeMemberGender(null), '')

  assert.equal(extractMemberHealthNote({ healthNote: 'Đau lưng nhẹ' }), 'Đau lưng nhẹ')
  assert.equal(extractMemberHealthNote({ healthNotes: 'Không bệnh nền' }), 'Không bệnh nền')
  assert.equal(extractMemberHealthNote({ health_note: 'Dị ứng hải sản' }), 'Dị ứng hải sản')

  const apiMember = {
    id: '12',
    code: 'M0012',
    name: 'Nguyễn Văn A',
    phone: '0901234567',
    email: 'a@example.com',
    dob: '1995-05-15T00:00:00',
    gender: 'Nam',
    address: '123 Nguyễn Huệ, Q.1, TP.HCM',
    healthNotes: 'Tốt',
    healthNote: 'Tốt',
  }

  const formValues = mapMemberApiToForm(apiMember)
  assert.deepEqual(formValues, {
    name: 'Nguyễn Văn A',
    phone: '0901234567',
    email: 'a@example.com',
    dob: '1995-05-15',
    gender: 'Nam',
    address: '123 Nguyễn Huệ, Q.1, TP.HCM',
    healthNote: 'Tốt',
  })

  const createPayload = buildMemberSubmitPayload(
    {
      name: '  Trần B ',
      phone: ' 0911223344 ',
      email: '',
      dob: '',
      gender: 'Nữ',
      address: '  456 Lê Lợi  ',
      healthNote: '  Ổn định ',
    },
    { isEdit: false }
  )
  assert.equal(createPayload.gender, 'Nữ')
  assert.equal(createPayload.address, '456 Lê Lợi')
  assert.equal(createPayload.healthNote, 'Ổn định')
  assert.equal(createPayload.healthNotes, 'Ổn định')
  assert.equal(createPayload.email, null)

  const editClearPayload = buildMemberSubmitPayload(
    {
      name: 'Trần B',
      phone: '0911223344',
      email: '',
      dob: '',
      gender: '',
      address: '',
      healthNote: '',
    },
    { isEdit: true }
  )
  assert.equal(editClearPayload.gender, '')
  assert.equal(editClearPayload.address, '')
  assert.equal(editClearPayload.healthNote, '')
  assert.equal(editClearPayload.healthNotes, '')

  const membersPageSrc = fs.readFileSync(path.join(__dirname, 'src/pages/members/MembersPage.jsx'), 'utf-8')
  assert.ok(membersPageSrc.includes('MemberDetailModal'), 'MembersPage must render MemberDetailModal')
  assert.ok(membersPageSrc.includes('Xem'), 'MembersPage must include Xem action button')

  const memberDetailSrc = fs.readFileSync(path.join(__dirname, 'src/pages/members/MemberDetailModal.jsx'), 'utf-8')
  assert.ok(memberDetailSrc.includes('extractMemberHealthNote'), 'MemberDetailModal must bind healthNote')
  assert.ok(memberDetailSrc.includes('detail.address'), 'MemberDetailModal must bind address')
  assert.ok(memberDetailSrc.includes('genderLabel'), 'MemberDetailModal must bind gender')

  console.log('✓ PASS: UC06 Member gender/address/healthNote mapping and View/Edit modals verified')
}

// 2. UC05 Logout confirmation modal verification
{
  const headerSrc = fs.readFileSync(path.join(__dirname, 'src/components/common/Header.jsx'), 'utf-8')
  assert.ok(
    headerSrc.includes('Bạn có chắc chắn muốn đăng xuất khỏi hệ thống?'),
    'Header must show exact SRS logout confirmation prompt'
  )
  assert.ok(headerSrc.includes('confirmLabel="Đăng xuất"'), 'Logout modal must have Đăng xuất button')
  assert.ok(headerSrc.includes('cancelLabel="Hủy"'), 'Logout modal must have Hủy button')
  assert.ok(headerSrc.includes('setIsLogoutConfirmOpen(true)'), 'Header logout button must open confirmation modal')

  const useAuthSrc = fs.readFileSync(path.join(__dirname, 'src/hooks/useAuth.js'), 'utf-8')
  assert.ok(useAuthSrc.includes('clearStoredAuth()'), 'useLogout must clear all stored JWT tokens')
  assert.ok(useAuthSrc.includes("navigate('/login', { replace: true })"), 'useLogout must navigate to /login')

  console.log('✓ PASS: UC05 Logout confirmation modal and token cleanup verified')
}

// 3. Role-based ProtectedRoute & 403 interceptor verification
{
  const protectedRouteSrc = fs.readFileSync(path.join(__dirname, 'src/components/routing/ProtectedRoute.jsx'), 'utf-8')
  assert.ok(protectedRouteSrc.includes("STAFF: '/staff'"), 'ProtectedRoute must map STAFF home to /staff')
  assert.equal(FORBIDDEN_ACCESS_MESSAGE, 'Bạn không có quyền truy cập chức năng này')
  assert.ok(
    protectedRouteSrc.includes('FORBIDDEN_ACCESS_MESSAGE'),
    'ProtectedRoute must show FORBIDDEN_ACCESS_MESSAGE toast'
  )

  const appSrc = fs.readFileSync(path.join(__dirname, 'src/App.jsx'), 'utf-8')
  assert.ok(appSrc.includes('<ProtectedRoute allowedRoles={[\'ADMIN\']} />'), 'App must guard /admin/* with ProtectedRoute')
  assert.ok(appSrc.includes('registerNavigateHandler'), 'App must bridge router navigation to axiosClient')

  const responseErrorHandler = axiosClient.interceptors.response.handlers[0].rejected
  let redirectedTo = null
  registerNavigateHandler((to) => {
    redirectedTo = to
  })

  // 403 on login (locked account) must NOT redirect to /staff
  await assert.rejects(
    () =>
      responseErrorHandler({
        response: { status: 403, data: { message: 'Account locked' } },
        config: { url: '/auth/login' },
      }),
    (err) => err.response?.status === 403
  )
  assert.equal(redirectedTo, null)

  // 403 when logged in as ADMIN must NOT redirect to /staff
  useAuthStore.getState().setAuth({ id: 1, name: 'Admin', role: 'ADMIN' }, 'admin-token')
  await assert.rejects(
    () =>
      responseErrorHandler({
        response: { status: 403, data: { message: 'Forbidden' } },
        config: { url: '/admin/special' },
      }),
    (err) => err.response?.status === 403
  )
  assert.equal(redirectedTo, null)

  // 403 when logged in as STAFF MUST redirect to /staff with warning userMessage
  useAuthStore.getState().setAuth({ id: 2, name: 'Staff', role: 'STAFF' }, 'staff-token')
  await assert.rejects(
    () =>
      responseErrorHandler({
        response: { status: 403, data: { message: 'Forbidden' } },
        config: { url: '/admin/dashboard' },
      }),
    (err) => err.response?.status === 403 && err.userMessage === 'Bạn không có quyền truy cập chức năng này'
  )
  assert.equal(redirectedTo, '/staff')

  registerNavigateHandler(null)
  useAuthStore.getState().clearAuth()

  console.log('✓ PASS: ProtectedRoute and Axios 403 redirect to /staff verified')
}

// 4. UC07 Scrollable voucher dropdown & GET /api/vouchers/active
{
  const originalGet = axiosClient.get
  let requestedUrl = ''
  axiosClient.get = async (url) => {
    requestedUrl = url
    return {
      data: [
        {
          id: '1',
          code: 'SUMMER20',
          name: 'Ưu đãi hè',
          discountType: 'PERCENTAGE',
          discountValue: 20,
          minOrderAmount: 500000,
          maxDiscountAmount: 100000,
        },
        {
          id: '2',
          code: 'SAVE50K',
          name: 'Giảm thẳng 50K',
          discountType: 'FIXED',
          discountValue: 50000,
          minOrderAmount: 0,
        },
      ],
    }
  }

  try {
    const activeVouchers = await getActiveVouchers()
    assert.equal(requestedUrl, '/vouchers/active')
    assert.equal(activeVouchers.length, 2)
    assert.ok(formatVoucherDiscountLabel(activeVouchers[0]).includes('20%'))
    assert.ok(formatVoucherMinOrderLabel(activeVouchers[0]).includes('500.000'))
    assert.ok(formatVoucherSummary(activeVouchers[1]).includes('SAVE50K'))
    assert.equal(formatVoucherMinOrderLabel(activeVouchers[1]), 'Không yêu cầu đơn tối thiểu')
  } finally {
    axiosClient.get = originalGet
  }

  const subModalSrc = fs.readFileSync(path.join(__dirname, 'src/pages/members/SubscriptionModal.jsx'), 'utf-8')
  assert.ok(subModalSrc.includes('3. Voucher (không bắt buộc)'), 'SubscriptionModal must show section 3. Voucher')
  assert.ok(subModalSrc.includes('useActiveVouchersQuery'), 'SubscriptionModal must call GET /api/vouchers/active hook')
  assert.ok(subModalSrc.includes('overflow-y-auto') && subModalSrc.includes('max-h-56'), 'Dropdown must be scrollable with max-height and overflow-y: auto')

  console.log('✓ PASS: UC07 GET /api/vouchers/active and scrollable dropdown verified')
}

// 5. Admin voucher copy fix
{
  let copiedViaExecCommand = false
  globalThis.document.execCommand = (cmd) => {
    if (cmd === 'copy') {
      copiedViaExecCommand = true
      return true
    }
    return false
  }

  // Fallback path when navigator.clipboard is unavailable (e.g. HTTP ALB)
  const fallbackOk = await copyToClipboard('GYM2026')
  assert.equal(fallbackOk, true)
  assert.equal(copiedViaExecCommand, true)

  const vouchersPageSrc = fs.readFileSync(path.join(__dirname, 'src/pages/admin/VouchersPage.jsx'), 'utf-8')
  assert.ok(vouchersPageSrc.includes('copyToClipboard'), 'VouchersPage must use copyToClipboard helper')
  assert.ok(vouchersPageSrc.includes('showSuccessToast'), 'VouchersPage must import and use showSuccessToast')
  assert.ok(!/\btoast\.(success|error)\b/.test(vouchersPageSrc), 'VouchersPage must not reference unimported toast')

  console.log('✓ PASS: Admin voucher copy button and HTTP clipboard fallback verified')
}

console.log('\n--- ALL UC05 / UC06 / UC07 / RBAC / COPY FIX TESTS PASSED 100%! ---')
