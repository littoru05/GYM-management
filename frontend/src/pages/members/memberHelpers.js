const GENDER_ALIAS_MAP = {
  MALE: 'Nam',
  NAM: 'Nam',
  FEMALE: 'Nữ',
  NU: 'Nữ',
  NỮ: 'Nữ',
  OTHER: 'Khác',
  KHAC: 'Khác',
  KHÁC: 'Khác',
}

export function normalizeMemberGender(value) {
  if (!value || typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  return GENDER_ALIAS_MAP[trimmed.toUpperCase()] || trimmed
}

export function extractMemberHealthNote(member) {
  if (!member) return ''
  const raw = member.healthNote ?? member.healthNotes ?? member.health_note ?? ''
  return typeof raw === 'string' ? raw : String(raw || '')
}

export function mapMemberApiToForm(member) {
  if (!member) {
    return {
      name: '',
      phone: '',
      email: '',
      dob: '',
      gender: '',
      address: '',
      healthNote: '',
    }
  }

  return {
    name: member.name || '',
    phone: member.phone || '',
    email: member.email || '',
    dob: member.dob ? String(member.dob).slice(0, 10) : '',
    gender: normalizeMemberGender(member.gender),
    address: member.address || '',
    healthNote: extractMemberHealthNote(member),
  }
}

export function buildMemberSubmitPayload(values, { isEdit = false } = {}) {
  const email = values.email?.trim() || ''
  const gender = values.gender?.trim() || ''
  const address = values.address?.trim() || ''
  const healthNote = (values.healthNote ?? values.healthNotes ?? '').trim()

  return {
    name: values.name?.trim() || '',
    phone: values.phone?.trim() || '',
    email: isEdit ? email : email || null,
    dob: values.dob || null,
    // Keep empty string on PUT so backend MemberMapper.applyProfileFields clears cleared fields
    gender: isEdit ? gender : gender || null,
    address: isEdit ? address : address || null,
    healthNote: isEdit ? healthNote : healthNote || null,
    healthNotes: isEdit ? healthNote : healthNote || null,
  }
}
