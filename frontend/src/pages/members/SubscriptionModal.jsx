import { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { TicketPercent, CheckCircle2, XCircle, X, ChevronDown, Loader2 } from 'lucide-react'
import Modal from '../../components/common/Modal'
import Select from '../../components/common/Select'
import Input from '../../components/common/Input'
import Textarea from '../../components/common/Textarea'
import Button from '../../components/common/Button'
import { usePackagesQuery } from '../../hooks/usePackages'
import { useRegisterSubscription } from '../../hooks/useMembers'
import { useActiveVouchersQuery } from '../../hooks/usePromotions'
import { formatCurrency } from '../../utils/formatters'
import * as voucherService from '../../services/voucherService'
import { showErrorToast, showSuccessToast, formatErrorMessage } from '../../utils/toastService'

const schema = yup.object({
  membershipId: yup.string().required('Vui lòng chọn gói tập'),
  startDate: yup.string().required('Vui lòng chọn ngày bắt đầu'),
  notes: yup.string().nullable().transform((v) => v || null),
})

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function SubscriptionModal({ open, onClose, member }) {
  const { data: packages, isLoading: isLoadingPackages } = usePackagesQuery({ status: 'ACTIVE' })
  const {
    data: activeVouchers = [],
    isLoading: isLoadingVouchers,
    isError: isVoucherLoadError,
  } = useActiveVouchersQuery({ enabled: open })
  const registerMutation = useRegisterSubscription()
  const isSubmittingRef = useRef(false)
  const dropdownRef = useRef(null)

  const [voucherCodeInput, setVoucherCodeInput] = useState('')
  const [appliedVoucher, setAppliedVoucher] = useState(null)
  const [pendingVoucherCode, setPendingVoucherCode] = useState('')
  const [voucherError, setVoucherError] = useState('')
  const [isValidatingVoucher, setIsValidatingVoucher] = useState(false)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [voucherSearch, setVoucherSearch] = useState('')
  const appliedVoucherCodeRef = useRef(null)

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { membershipId: '', startDate: todayIso(), notes: '' },
  })

  useEffect(() => {
    appliedVoucherCodeRef.current = appliedVoucher?.code || null
  }, [appliedVoucher])

  useEffect(() => {
    if (open) {
      isSubmittingRef.current = false
      reset({ membershipId: '', startDate: todayIso(), notes: '' })
      setVoucherCodeInput('')
      setVoucherSearch('')
      setAppliedVoucher(null)
      setPendingVoucherCode('')
      setVoucherError('')
      setIsDropdownOpen(false)
    }
  }, [open, reset])

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    if (!isDropdownOpen) return
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isDropdownOpen])

  const selectedMembershipId = watch('membershipId')
  const selectedPackage = useMemo(
    () => packages?.find((p) => String(p.id) === String(selectedMembershipId)),
    [packages, selectedMembershipId]
  )

  const packageOptions = useMemo(
    () => (packages || []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.durationMonths} tháng)` })),
    [packages]
  )

  const filteredVouchers = useMemo(() => {
    const q = voucherSearch.trim().toUpperCase()
    if (!q) return activeVouchers
    return activeVouchers.filter((v) => {
      const code = (v.code || '').toUpperCase()
      const name = (v.name || '').toUpperCase()
      return code.includes(q) || name.includes(q)
    })
  }, [activeVouchers, voucherSearch])

  const applyVoucherCode = useCallback(
    async (rawCode, pkg = selectedPackage) => {
      const code = (rawCode || '').trim().toUpperCase()
      if (!code) {
        setVoucherError('Vui lòng chọn hoặc nhập mã voucher')
        return
      }
      if (!pkg) {
        setPendingVoucherCode(code)
        setVoucherError('Vui lòng chọn gói tập để áp dụng mã voucher đã chọn')
        return
      }

      setIsValidatingVoucher(true)
      setVoucherError('')
      setPendingVoucherCode('')

      try {
        const result = await voucherService.validateVoucher({
          code,
          membershipId: pkg.id,
          orderAmount: pkg.price,
          memberId: member?.id,
        })
        setAppliedVoucher(result)
        setVoucherCodeInput(result.code || code)
        setVoucherSearch('')
        setVoucherError('')
        setIsDropdownOpen(false)
        showSuccessToast(`Đã áp dụng mã ${result.code}: Giảm ${formatCurrency(result.discountAmount)}`)
      } catch (err) {
        setAppliedVoucher(null)
        const errDisplay = formatErrorMessage(err, 'Mã voucher không tồn tại hoặc đã hết hạn.')
        setVoucherError(errDisplay)
        showErrorToast(err, 'Mã voucher không tồn tại hoặc đã hết hạn.')
      } finally {
        setIsValidatingVoucher(false)
      }
    },
    [selectedPackage, member?.id]
  )

  // Tự động kiểm tra lại voucher đã áp dụng (hoặc voucher vừa chọn trước khi chọn gói) khi đổi gói tập
  useEffect(() => {
    if (!selectedPackage) return

    if (pendingVoucherCode && !appliedVoucherCodeRef.current) {
      applyVoucherCode(pendingVoucherCode, selectedPackage)
      return
    }

    const activeCode = appliedVoucherCodeRef.current
    if (!activeCode) return

    let isMounted = true
    voucherService
      .validateVoucher({
        code: activeCode,
        membershipId: selectedPackage.id,
        orderAmount: selectedPackage.price,
        memberId: member?.id,
      })
      .then((res) => {
        if (isMounted) {
          setAppliedVoucher(res)
          setVoucherError('')
        }
      })
      .catch((err) => {
        if (isMounted) {
          setAppliedVoucher(null)
          setVoucherError(`Voucher không áp dụng được cho gói mới: ${err.message}`)
        }
      })

    return () => {
      isMounted = false
    }
  }, [selectedPackage, member?.id, pendingVoucherCode, applyVoucherCode])

  const handleApplyVoucher = () => {
    applyVoucherCode(voucherCodeInput)
  }

  const handleSelectVoucherFromList = (voucher) => {
    const code = (voucher?.code || '').trim().toUpperCase()
    setVoucherCodeInput(code)
    setVoucherSearch('')
    setIsDropdownOpen(false)
    applyVoucherCode(code)
  }

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null)
    setPendingVoucherCode('')
    setVoucherCodeInput('')
    setVoucherSearch('')
    setVoucherError('')
    showSuccessToast('Đã gỡ bỏ mã giảm giá.')
  }

  // Tính toán số tiền thanh toán cuối cùng
  const finalPrice = useMemo(() => {
    if (!selectedPackage) return 0
    if (appliedVoucher) {
      return appliedVoucher.finalPrice ?? appliedVoucher.finalAmount ?? (selectedPackage.price - appliedVoucher.discountAmount)
    }
    return selectedPackage.price
  }, [selectedPackage, appliedVoucher])

  const onSubmit = (values) => {
    // Chặn triệt để bấm nhiều lần gây trùng lặp đăng ký gói tập
    if (registerMutation.isPending || isSubmittingRef.current) return
    isSubmittingRef.current = true

    registerMutation.mutate(
      {
        memberId: member.id,
        payload: {
          membershipId: Number(values.membershipId),
          startDate: values.startDate,
          notes: values.notes,
          voucherCode: appliedVoucher ? appliedVoucher.code : undefined,
          paidPrice: finalPrice,
        },
      },
      {
        onSuccess: () => {
          isSubmittingRef.current = false
          onClose()
        },
        onError: () => {
          isSubmittingRef.current = false
        },
      }
    )
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (registerMutation.isPending || isSubmittingRef.current) return
    handleSubmit(onSubmit)(e)
  }

  if (!member) return null

  return (
    <Modal open={open} onClose={onClose} title={`Đăng ký gói tập cho ${member.name}`}>
      <form onSubmit={handleFormSubmit} noValidate>
        <fieldset disabled={registerMutation.isPending} className="space-y-4">
          <p className="text-sm text-gray-500">
            Hội viên: <span className="font-medium text-gray-800">{member.name}</span> · Mã: {member.code}
          </p>

          <Controller
            control={control}
            name="membershipId"
            render={({ field }) => (
              <Select
                label="Gói tập *"
                placeholder={isLoadingPackages ? 'Đang tải danh sách gói...' : 'Chọn gói tập'}
                options={packageOptions}
                error={errors.membershipId?.message}
                {...field}
              />
            )}
          />

          <Input label="Ngày bắt đầu kích hoạt *" type="date" error={errors.startDate?.message} {...register('startDate')} />

          {/* Mục 3. Voucher (không bắt buộc) - Danh sách cuộn kết hợp nhập/tìm mã */}
          <div ref={dropdownRef} className="relative">
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700">
                3. Voucher (không bắt buộc)
              </label>
              {!isLoadingVouchers && activeVouchers.length > 0 && !appliedVoucher && (
                <span className="text-[11px] font-medium text-primary-600">
                  {activeVouchers.length} mã khả dụng
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <TicketPercent className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="text"
                  role="combobox"
                  aria-expanded={isDropdownOpen}
                  aria-controls="active-voucher-listbox"
                  placeholder="Chọn voucher từ danh sách hoặc nhập mã..."
                  value={voucherCodeInput}
                  onFocus={() => {
                    if (!appliedVoucher) {
                      setVoucherSearch('')
                      setIsDropdownOpen(true)
                    }
                  }}
                  onClick={() => {
                    if (!appliedVoucher) {
                      setVoucherSearch('')
                      setIsDropdownOpen(true)
                    }
                  }}
                  onChange={(e) => {
                    const upper = e.target.value.toUpperCase()
                    setVoucherCodeInput(upper)
                    setVoucherSearch(upper)
                    setPendingVoucherCode('')
                    setIsDropdownOpen(true)
                    if (voucherError) setVoucherError('')
                  }}
                  disabled={registerMutation.isPending || !!appliedVoucher || isValidatingVoucher}
                  className="block w-full rounded-lg border border-gray-300 py-2 pl-9 pr-9 text-sm uppercase placeholder:normal-case focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:bg-gray-100 disabled:text-gray-500"
                />
                {!appliedVoucher && (
                  <button
                    type="button"
                    aria-label="Mở danh sách voucher khả dụng"
                    disabled={registerMutation.isPending || isValidatingVoucher}
                    onClick={() => {
                      setVoucherSearch('')
                      setIsDropdownOpen((prev) => !prev)
                    }}
                    className="absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-400 hover:text-gray-600"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}
              </div>

              {appliedVoucher ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleRemoveVoucher}
                  disabled={registerMutation.isPending}
                  icon={X}
                  className="border-red-200 text-red-600 hover:bg-red-50"
                >
                  Gỡ bỏ
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleApplyVoucher}
                  loading={isValidatingVoucher}
                  disabled={registerMutation.isPending || isValidatingVoucher || !voucherCodeInput.trim() || !selectedPackage}
                >
                  Áp dụng
                </Button>
              )}
            </div>

            {/* Danh sách thả xuống có thanh cuộn (max-height + overflow-y: auto) */}
            {isDropdownOpen && !appliedVoucher && (
              <div
                id="active-voucher-listbox"
                role="listbox"
                data-testid="voucher-scrollable-dropdown"
                className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-xl ring-1 ring-black/5"
                style={{ maxHeight: '224px', overflowY: 'auto' }}
              >
                {isLoadingVouchers ? (
                  <div className="flex items-center justify-center gap-2 px-4 py-4 text-xs text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin text-primary-500" />
                    <span>Đang tải danh sách voucher khả dụng...</span>
                  </div>
                ) : isVoucherLoadError ? (
                  <div className="px-4 py-3 text-xs text-red-600">
                    Không thể tải danh sách voucher. Bạn vẫn có thể nhập mã thủ công.
                  </div>
                ) : filteredVouchers.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-gray-500">
                    {voucherSearch.trim()
                      ? `Không tìm thấy voucher phù hợp với "${voucherSearch.trim()}".`
                      : 'Hiện chưa có voucher khuyến mãi nào đang hoạt động.'}
                  </div>
                ) : (
                  filteredVouchers.map((voucher) => {
                    const minOrder = Number(voucher.minOrderAmount ?? voucher.minOrderValue ?? 0)
                    const isBelowMinOrder =
                      Boolean(selectedPackage) && minOrder > 0 && Number(selectedPackage.price) < minOrder
                    const discountLabel = voucherService.formatVoucherDiscountLabel(voucher)
                    const minOrderLabel = voucherService.formatVoucherMinOrderLabel(voucher)

                    return (
                      <button
                        key={voucher.id || voucher.code}
                        type="button"
                        role="option"
                        aria-selected={voucherCodeInput === voucher.code}
                        data-testid={`voucher-option-${voucher.code}`}
                        onClick={() => handleSelectVoucherFromList(voucher)}
                        className="flex w-full flex-col gap-0.5 border-b border-gray-100 px-3.5 py-2.5 text-left last:border-b-0 hover:bg-primary-50/70 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="rounded bg-primary-50 px-2 py-0.5 font-mono font-bold text-primary-700 border border-primary-200">
                              {voucher.code}
                            </span>
                            <span className="text-gray-400">–</span>
                            <span className="font-semibold text-emerald-700">{discountLabel}</span>
                            <span className="text-gray-400">–</span>
                            <span className={isBelowMinOrder ? 'font-medium text-amber-600' : 'text-gray-600'}>
                              {minOrderLabel}
                            </span>
                          </div>
                          {isBelowMinOrder && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                              Chưa đủ đơn tối thiểu
                            </span>
                          )}
                        </div>
                        {voucher.name && (
                          <span className="text-[11px] text-gray-500 truncate">{voucher.name}</span>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            )}

            {/* Thông báo voucher hợp lệ */}
            {appliedVoucher && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
                <span>
                  Đã áp dụng mã <strong className="font-semibold">{appliedVoucher.code}</strong>:{' '}
                  {appliedVoucher.name ? `${appliedVoucher.name} - ` : ''}giảm {formatCurrency(appliedVoucher.discountAmount)}
                </span>
              </div>
            )}

            {/* Thông báo lỗi voucher */}
            {voucherError && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600">
                <XCircle className="h-3.5 w-3.5 flex-shrink-0" />
                <span>{voucherError}</span>
              </div>
            )}
          </div>

          <Textarea label="Ghi chú" placeholder="Đăng ký tại quầy lễ tân" rows={2} {...register('notes')} />

          {/* Bảng tổng kết số tiền */}
          <div className="rounded-lg bg-gray-50 p-4">
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>Đơn giá gói tập</span>
              <span>{selectedPackage ? formatCurrency(selectedPackage.price) : '—'}</span>
            </div>

            {appliedVoucher && (
              <div className="mt-1 flex items-center justify-between text-sm text-emerald-600">
                <span>Giảm giá ({appliedVoucher.code})</span>
                <span className="font-medium">-{formatCurrency(appliedVoucher.discountAmount)}</span>
              </div>
            )}

            <div className="mt-3 border-t border-gray-200 pt-2 flex items-center justify-between text-base font-bold text-gray-900">
              <span>Tổng số tiền cần thanh toán</span>
              <span className="text-primary-600">{formatCurrency(finalPrice)}</span>
            </div>
          </div>
        </fieldset>

        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={registerMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" loading={registerMutation.isPending} disabled={registerMutation.isPending}>
            {registerMutation.isPending ? 'Đang xử lý đăng ký...' : 'Xác nhận đăng ký'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default SubscriptionModal
