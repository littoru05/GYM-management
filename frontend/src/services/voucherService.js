import axiosClient from '../api/axiosClient.js'
import { formatCurrency } from '../utils/formatters.js'

/**
 * Lấy danh sách voucher đang hoạt động khả dụng cho Staff chọn khi bán gói tập
 * Kết nối REST API: GET /api/vouchers/active
 * @returns {Promise<Array>}
 */
export async function getActiveVouchers() {
  const response = await axiosClient.get('/vouchers/active')
  const raw = response.data?.data ?? response.data
  return Array.isArray(raw) ? raw : []
}

export function formatVoucherDiscountLabel(voucher) {
  if (!voucher) return ''
  const type = String(voucher.discountType || '').toUpperCase()
  const value = Number(voucher.discountValue) || 0

  if (type === 'PERCENTAGE' || type === 'PERCENT') {
    const maxDiscount = Number(voucher.maxDiscountAmount ?? voucher.maxDiscount ?? 0)
    return maxDiscount > 0
      ? `Giảm ${value}% (tối đa ${formatCurrency(maxDiscount)})`
      : `Giảm ${value}%`
  }

  if (type === 'FREE') {
    return 'Miễn phí 100%'
  }

  return `Giảm ${formatCurrency(value)}`
}

export function formatVoucherMinOrderLabel(voucher) {
  if (!voucher) return 'Không yêu cầu đơn tối thiểu'
  const minOrder = Number(voucher.minOrderAmount ?? voucher.minOrderValue ?? 0)
  return minOrder > 0
    ? `Đơn tối thiểu ${formatCurrency(minOrder)}`
    : 'Không yêu cầu đơn tối thiểu'
}

export function formatVoucherSummary(voucher) {
  if (!voucher) return ''
  return `${voucher.code} – ${formatVoucherDiscountLabel(voucher)} – ${formatVoucherMinOrderLabel(voucher)}`
}

/**
 * Kiểm tra tính hợp lệ của mã voucher khi mua gói tập hoặc thanh toán
 * @param {Object} params
 * @param {string} params.code Mã voucher
 * @param {number} [params.membershipId] ID gói tập
 * @param {number} [params.orderAmount] Giá trị gói tập trước khi giảm
 * @param {number} [params.memberId] ID hội viên
 * @returns {Promise<Object>} Thông tin chiết khấu, số tiền giảm và giá cuối cùng
 */
export async function validateVoucher({ code, membershipId, orderAmount, memberId }) {
  if (!code || !code.trim()) {
    throw new Error('Vui lòng nhập mã voucher')
  }

  const payload = {
    code: code.trim().toUpperCase(),
    membershipId: membershipId ? Number(membershipId) : undefined,
    orderAmount: orderAmount !== undefined && orderAmount !== null ? Number(orderAmount) : undefined,
    memberId: memberId ? Number(memberId) : undefined,
  }

  try {
    const response = await axiosClient.post('/vouchers/validate', payload)
    return response.data?.data || response.data
  } catch (err) {
    const msg = err.response?.data?.message || err.message || 'Mã voucher không hợp lệ'
    throw new Error(msg)
  }
}
