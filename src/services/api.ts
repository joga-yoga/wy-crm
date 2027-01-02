import axios, { type AxiosResponse } from 'axios'
import {
  type AdminEvent,
  type AdminEventPayload,
  type AdminInstructor,
  type AdminInstructorPayload,
  type AdminLocation,
  type AdminLocationPayload,
  type AdminInquiry,
  type AdminInquiryCreatePayload,
  type AdminInquiryUpdatePayload,
  type CRMMe,
  type CityItem,
  type YogaStyle,
} from '@/types/admin-core'
import {
  type DirectoryCategoryOption,
  type DirectoryOrganizer,
  type OrganizerCheck,
  type DirectoryCity,
  type DirectoryCityUpdatePayload,
  type DirectoryListingDetail,
  type DirectoryListingPage,
  type DirectoryListingsParams,
  type DirectoryListingUpdatePayload,
  type DirectoryRemovalRequest,
  type DirectoryRemovalStatus,
} from '@/types/admin-directory'
import {
  type AdminPartnerCreateAsAdminPayload,
  type AdminPartnerPayload,
  type AdminPartner,
} from '@/types/admin-partner'
import {
  type AdminAmenity,
  type AdminAmenityPayload,
  type AdminSportCard,
  type AdminSportCardPayload,
  type AdminStudio,
  type AdminStudioPayload,
} from '@/types/admin-studio'
import { type AdminUserPayload, type AdminUser } from '@/types/admin-user'
import { type CRMUser } from '@/types/crm-user'
import type {
  Discovery,
  Source,
  Prepared,
  Preview,
  Published,
  Work,
  Photo,
  LibraryPhoto,
} from '@/types/directory-offer'
import type { RemovalPreview, RemovalTarget } from '@/types/removal'
import { useAuthStore } from '@/stores/auth-store'
import { count, observe } from '@/stores/offer-metrics'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const CRM_USERS_ENDPOINT = '/crm/users'
const CRM_AUTH_ENDPOINT = '/crm/auth'
const CRM_ADMIN_USERS_ENDPOINT = '/crm/admin/users'
const CRM_ADMIN_PARTNERS_ENDPOINT = '/crm/admin/partners'
const CRM_ADMIN_RETREATS_ENDPOINT = '/crm/admin/retreats'
const CRM_ADMIN_WORKSHOPS_ENDPOINT = '/crm/admin/workshops'
const CRM_ADMIN_COURSES_ENDPOINT = '/crm/admin/courses'
const CRM_ADMIN_INSTRUCTORS_ENDPOINT = '/crm/admin/instructors'
const CRM_ADMIN_LOCATIONS_ENDPOINT = '/crm/admin/locations'
// URL path is legacy and intentionally unchanged — see T15 scope decision.
const CRM_ADMIN_INQUIRIES_ENDPOINT = '/crm/admin/orders'
const CRM_ADMIN_STUDIOS_ENDPOINT = '/crm/admin/studios'
const CRM_ADMIN_SPORT_CARDS_ENDPOINT = '/crm/admin/sport-cards'
const CRM_ADMIN_AMENITIES_ENDPOINT = '/crm/admin/amenities'
const CRM_ADMIN_DIRECTORY_ENDPOINT = '/crm/admin/directory'

const apiClient = axios.create({
  baseURL: API_URL,
})

apiClient.interceptors.request.use((config) => {
  if (config.method === 'get') config.timeout = 30_000
  const accessToken = useAuthStore.getState().auth.accessToken

  if (!accessToken && config.method === 'get') {
    throw new axios.CanceledError('Session ended')
  }
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  return config
})

// A late mutation may finish after sign-out, even after the QueryClient was
// cleared. Never pass its result to a new session's cache or success handlers.
apiClient.interceptors.response.use((response) => {
  const owner = response.config.headers.Authorization
  if (owner && owner !== `Bearer ${useAuthStore.getState().auth.accessToken}`) {
    throw new axios.CanceledError('Session changed')
  }
  return response
})

function measure(response?: AxiosResponse, config = response?.config) {
  if (
    !config?.headers.Authorization ||
    config.headers.Authorization !==
      `Bearer ${useAuthStore.getState().auth.accessToken}`
  )
    return
  const stage = config.url?.match(
    /\/directory\/listings\/[^/]+\/offers\/(extract|find|prepare)$/
  )?.[1]
  if (!stage) return
  observe(response?.headers['server-timing'])
  if (stage === 'extract') {
    count('checked')
    if (!response || response.status >= 400) count('unavailable')
  }
}
apiClient.interceptors.response.use(
  (response) => {
    measure(response)
    return response
  },
  (error) => {
    if (axios.isAxiosError(error)) measure(error.response, error.config)
    return Promise.reject(error)
  }
)

// A missing or malformed response must never appear as an empty list.
function requireList<T>(data: T[]): T[] {
  if (!Array.isArray(data)) throw new Error('Invalid list response')
  return data
}

export type CRMUserPayload = {
  full_name: string
  email: string
  role: CRMUser['role']
  is_active?: boolean
}

export async function getCRMUsers({ signal }: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<CRMUser[]>(CRM_USERS_ENDPOINT, {
    signal,
  })
  return requireList(data)
}

export async function getCRMUser(id: CRMUser['id'], signal?: AbortSignal) {
  const { data } = await apiClient.get<CRMUser>(`${CRM_USERS_ENDPOINT}/${id}`, {
    signal,
  })
  return data
}

export async function createCRMUser(payload: CRMUserPayload) {
  const { data } = await apiClient.post<CRMUser>(CRM_USERS_ENDPOINT, payload)
  return data
}

export async function updateCRMUser(
  id: CRMUser['id'],
  payload: Partial<Pick<CRMUser, 'role' | 'is_active'>>
) {
  const { data } = await apiClient.patch<CRMUser>(
    `${CRM_USERS_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function deleteCRMUser(id: CRMUser['id']) {
  await apiClient.delete(`${CRM_USERS_ENDPOINT}/${id}`)
}

export async function requestCRMOTP(email: string) {
  const { data } = await apiClient.post<{ message: string }>(
    `${CRM_AUTH_ENDPOINT}/request-otp`,
    { email }
  )
  return data
}

export async function verifyCRMOTP(email: string, code: string) {
  const { data } = await apiClient.post<{
    access_token: string
    token_type: string
  }>(`${CRM_AUTH_ENDPOINT}/verify-otp`, { email, code })
  return data
}

export async function getCRMMe({ signal }: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<CRMMe>(`${CRM_AUTH_ENDPOINT}/me`, {
    signal,
  })
  return data
}

export async function getAdminUsers({ signal }: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminUser[]>(CRM_ADMIN_USERS_ENDPOINT, {
    signal,
  })
  return requireList(data)
}

export async function getAdminUser(id: AdminUser['id'], signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminUser>(
    `${CRM_ADMIN_USERS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminUser(payload: AdminUserPayload) {
  const { data } = await apiClient.post<AdminUser>(
    CRM_ADMIN_USERS_ENDPOINT,
    payload
  )
  return data
}

export async function updateAdminUser(
  id: AdminUser['id'],
  payload: Partial<AdminUserPayload>
) {
  const { data } = await apiClient.patch<AdminUser>(
    `${CRM_ADMIN_USERS_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function getAdminPartners({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminPartner[]>(
    CRM_ADMIN_PARTNERS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminPartner(
  id: AdminPartner['id'],
  signal?: AbortSignal
) {
  const { data } = await apiClient.get<AdminPartner>(
    `${CRM_ADMIN_PARTNERS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminPartner(payload: AdminPartnerPayload) {
  const { data } = await apiClient.post<AdminPartner>(
    CRM_ADMIN_PARTNERS_ENDPOINT,
    payload
  )
  return data
}

export async function createAdminPartnerAsAdmin(
  payload: AdminPartnerCreateAsAdminPayload
) {
  const { data } = await apiClient.post<AdminPartner>(
    `${CRM_ADMIN_PARTNERS_ENDPOINT}/create-as-admin`,
    payload
  )
  return data
}

export async function updateAdminPartner(
  id: AdminPartner['id'],
  payload: Partial<AdminPartnerPayload>
) {
  const { data } = await apiClient.patch<AdminPartner>(
    `${CRM_ADMIN_PARTNERS_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function getAdminRetreats({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminEvent[]>(
    CRM_ADMIN_RETREATS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminRetreat(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminEvent>(
    `${CRM_ADMIN_RETREATS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminRetreat(payload: AdminEventPayload) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.post<AdminEvent>(
    CRM_ADMIN_RETREATS_ENDPOINT,
    {
      ...rest,
      partner_id: payload.partner_id ?? organizer_id,
    }
  )
  return data
}

export async function updateAdminRetreat(
  id: string,
  payload: AdminEventPayload
) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.patch<AdminEvent>(
    `${CRM_ADMIN_RETREATS_ENDPOINT}/${id}`,
    { ...rest, partner_id: payload.partner_id ?? organizer_id }
  )
  return data
}

export async function getAdminWorkshops({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminEvent[]>(
    CRM_ADMIN_WORKSHOPS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminWorkshop(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminEvent>(
    `${CRM_ADMIN_WORKSHOPS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminWorkshop(payload: AdminEventPayload) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.post<AdminEvent>(
    CRM_ADMIN_WORKSHOPS_ENDPOINT,
    {
      ...rest,
      partner_id: payload.partner_id ?? organizer_id,
    }
  )
  return data
}

export async function updateAdminWorkshop(
  id: string,
  payload: AdminEventPayload
) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.patch<AdminEvent>(
    `${CRM_ADMIN_WORKSHOPS_ENDPOINT}/${id}`,
    { ...rest, partner_id: payload.partner_id ?? organizer_id }
  )
  return data
}

export async function getAdminCourses({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminEvent[]>(
    CRM_ADMIN_COURSES_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminCourse(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminEvent>(
    `${CRM_ADMIN_COURSES_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminCourse(payload: AdminEventPayload) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.post<AdminEvent>(
    CRM_ADMIN_COURSES_ENDPOINT,
    {
      ...rest,
      partner_id: payload.partner_id ?? organizer_id,
    }
  )
  return data
}

export async function updateAdminCourse(
  id: string,
  payload: AdminEventPayload
) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.patch<AdminEvent>(
    `${CRM_ADMIN_COURSES_ENDPOINT}/${id}`,
    { ...rest, partner_id: payload.partner_id ?? organizer_id }
  )
  return data
}

export async function getAdminInstructors({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminInstructor[]>(
    CRM_ADMIN_INSTRUCTORS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminInstructor(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminInstructor>(
    `${CRM_ADMIN_INSTRUCTORS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminInstructor(payload: AdminInstructorPayload) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.post<AdminInstructor>(
    CRM_ADMIN_INSTRUCTORS_ENDPOINT,
    {
      ...rest,
      partner_id: payload.partner_id ?? organizer_id,
    }
  )
  return data
}

export async function updateAdminInstructor(
  id: string,
  payload: AdminInstructorPayload
) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.patch<AdminInstructor>(
    `${CRM_ADMIN_INSTRUCTORS_ENDPOINT}/${id}`,
    { ...rest, partner_id: payload.partner_id ?? organizer_id }
  )
  return data
}

export async function resolveAdminInstructor(payload: {
  email: string
  name?: string | null
  partner_id: string
  event_id?: string | null
}) {
  const { data } = await apiClient.post<{
    instructor_id: string
    claim_status: string
  }>(`${CRM_ADMIN_INSTRUCTORS_ENDPOINT}/resolve`, payload)
  return data
}

export async function attachEmailToAdminInstructor(id: string, email: string) {
  const { data } = await apiClient.post<AdminInstructor>(
    `${CRM_ADMIN_INSTRUCTORS_ENDPOINT}/${id}/email`,
    { email }
  )
  return data
}

export async function getAdminLocations({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminLocation[]>(
    CRM_ADMIN_LOCATIONS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function searchVenueAddresses(q: string, signal: AbortSignal) {
  const { data } = await apiClient.get<
    { place_id: string; description: string }[]
  >('/places/address', { params: { q }, signal })
  return data
}

export async function resolveVenueAddress(place_id: string) {
  const { data } = await apiClient.get<{
    place_id: string
    latitude: number | null
    longitude: number | null
    address: {
      address_line1: string
      city: string
      postal_code: string
      state_province: string
      country: string
      country_code: string
    }
  }>('/places/details', { params: { place_id, include_address: true } })
  const { latitude, longitude, address } = data
  if (
    !data.place_id ||
    !address?.address_line1 ||
    latitude == null ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    longitude == null ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw Error('Missing location details')
  return { ...address, latitude, longitude, google_place_id: data.place_id }
}

export async function getAdminLocation(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminLocation>(
    `${CRM_ADMIN_LOCATIONS_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminLocation(payload: AdminLocationPayload) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.post<AdminLocation>(
    CRM_ADMIN_LOCATIONS_ENDPOINT,
    {
      ...rest,
      partner_id: payload.partner_id ?? organizer_id,
    }
  )
  return data
}

export async function updateAdminLocation(
  id: string,
  payload: AdminLocationPayload
) {
  const { organizer_id, ...rest } = payload
  const { data } = await apiClient.patch<AdminLocation>(
    `${CRM_ADMIN_LOCATIONS_ENDPOINT}/${id}`,
    { ...rest, partner_id: payload.partner_id ?? organizer_id }
  )
  return data
}

export async function getAdminInquiries({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminInquiry[]>(
    CRM_ADMIN_INQUIRIES_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminInquiry(id: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<AdminInquiry>(
    `${CRM_ADMIN_INQUIRIES_ENDPOINT}/${id}`,
    { signal }
  )
  return data
}

export async function createAdminInquiry(payload: AdminInquiryCreatePayload) {
  const { data } = await apiClient.post<AdminInquiry>(
    CRM_ADMIN_INQUIRIES_ENDPOINT,
    payload
  )
  return data
}

export async function updateAdminInquiry(
  id: string,
  payload: AdminInquiryUpdatePayload
) {
  const { data } = await apiClient.patch<AdminInquiry>(
    `${CRM_ADMIN_INQUIRIES_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function deleteAdminInquiry(id: string) {
  await apiClient.delete(`${CRM_ADMIN_INQUIRIES_ENDPOINT}/${id}`)
}

export async function getAdminStudios({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminStudio[]>(
    CRM_ADMIN_STUDIOS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function getAdminStudio(id: string) {
  const { data } = await apiClient.get<AdminStudio>(
    `${CRM_ADMIN_STUDIOS_ENDPOINT}/${id}`
  )
  return data
}

export async function createAdminStudio(payload: AdminStudioPayload) {
  const { data } = await apiClient.post<AdminStudio>(
    CRM_ADMIN_STUDIOS_ENDPOINT,
    payload
  )
  return data
}

export async function updateAdminStudio(
  id: string,
  payload: AdminStudioPayload
) {
  const { data } = await apiClient.patch<AdminStudio>(
    `${CRM_ADMIN_STUDIOS_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function getAdminSportCards({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminSportCard[]>(
    CRM_ADMIN_SPORT_CARDS_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function createAdminSportCard(payload: AdminSportCardPayload) {
  const { data } = await apiClient.post<AdminSportCard>(
    CRM_ADMIN_SPORT_CARDS_ENDPOINT,
    payload
  )
  return data
}

export async function updateAdminSportCard(
  id: string,
  payload: AdminSportCardPayload
) {
  const { data } = await apiClient.patch<AdminSportCard>(
    `${CRM_ADMIN_SPORT_CARDS_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function deleteAdminSportCard(id: string) {
  await apiClient.delete(`${CRM_ADMIN_SPORT_CARDS_ENDPOINT}/${id}`)
}

export async function getAdminAmenities({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<AdminAmenity[]>(
    CRM_ADMIN_AMENITIES_ENDPOINT,
    { signal }
  )
  return requireList(data)
}

export async function createAdminAmenity(payload: AdminAmenityPayload) {
  const { data } = await apiClient.post<AdminAmenity>(
    CRM_ADMIN_AMENITIES_ENDPOINT,
    payload
  )
  return data
}

export async function updateAdminAmenity(
  id: string,
  payload: AdminAmenityPayload
) {
  const { data } = await apiClient.patch<AdminAmenity>(
    `${CRM_ADMIN_AMENITIES_ENDPOINT}/${id}`,
    payload
  )
  return data
}

export async function deleteAdminAmenity(id: string) {
  await apiClient.delete(`${CRM_ADMIN_AMENITIES_ENDPOINT}/${id}`)
}

export async function getYogaStyles({ signal }: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<YogaStyle[]>('/yoga-styles', { signal })
  return requireList(data)
}

export async function searchPlaces(
  q: string,
  signal?: AbortSignal
): Promise<CityItem[]> {
  const { data } = await apiClient.get<CityItem[]>('/places/search', {
    signal,
    params: { q },
  })
  return data
}

export async function getDirectoryListings(
  params: DirectoryListingsParams,
  signal?: AbortSignal
) {
  const { data } = await apiClient.get<DirectoryListingPage>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/listings`,
    { signal, params }
  )
  if (!Array.isArray(data?.items)) throw new Error('Invalid listings response')
  return data
}

export async function getDirectoryListing(
  externalId: string,
  signal?: AbortSignal
) {
  const { data } = await apiClient.get<DirectoryListingDetail>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/listings/${encodeURIComponent(externalId)}`,
    { signal }
  )
  return data
}

export async function updateDirectoryListing(
  externalId: string,
  payload: DirectoryListingUpdatePayload
) {
  const { data } = await apiClient.patch<DirectoryListingDetail>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/listings/${encodeURIComponent(externalId)}`,
    payload
  )
  return data
}

export async function getDirectoryCategories({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<DirectoryCategoryOption[]>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/categories`,
    { signal }
  )
  return requireList(data)
}

export async function getDirectoryCities({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await apiClient.get<DirectoryCity[]>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/cities`,
    { signal }
  )
  return requireList(data)
}

export async function updateDirectoryCity(
  slug: string,
  payload: DirectoryCityUpdatePayload
) {
  const { data } = await apiClient.patch<DirectoryCity>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/cities/${encodeURIComponent(slug)}`,
    payload
  )
  return data
}

export async function getDirectoryRemovalRequests(
  status?: DirectoryRemovalStatus,
  signal?: AbortSignal
) {
  const { data } = await apiClient.get<DirectoryRemovalRequest[]>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/removal-requests`,
    { signal, params: status ? { status } : undefined }
  )
  return requireList(data)
}

export async function updateDirectoryRemovalRequest(
  id: string,
  status: DirectoryRemovalStatus
) {
  const { data } = await apiClient.patch<DirectoryRemovalRequest>(
    `${CRM_ADMIN_DIRECTORY_ENDPOINT}/removal-requests/${id}`,
    { status }
  )
  return data
}

export type RecentChange = {
  kind: 'user' | 'partner' | 'studio' | 'workshop' | 'retreat' | 'course'
  id: string
  label: string | null
  at: string
}

export async function getRecentChanges({ signal }: { signal: AbortSignal }) {
  const { data } = await apiClient.get<RecentChange[]>('/crm/admin/recent', {
    signal,
  })
  return requireList(data)
}

export async function previewRemoval(
  target: RemovalTarget,
  signal: AbortSignal
) {
  const { data } = await apiClient.post<RemovalPreview>(
    '/crm/admin/removals/preview',
    target,
    { signal, timeout: 30000 }
  )
  if (
    data?.target?.scope !== target.scope ||
    data.target.id !== target.id ||
    !data.revision ||
    (target.scope === 'membership' &&
      (data.target.scope !== 'membership' ||
        data.target.studio_id !== target.studio_id))
  ) {
    throw new Error('Invalid removal preview')
  }
  return data
}

export async function confirmRemoval({
  target,
  revision,
}: Pick<RemovalPreview, 'target' | 'revision'>) {
  const { data } = await apiClient.post<{
    revision: string
    cleanup_failed: number
    media_retained: number
  }>('/crm/admin/removals/confirm', { ...target, revision })
  if (data?.revision !== revision) throw new Error('Unconfirmed response')
  return data
}

export async function getClassTemplates({ signal }: { signal: AbortSignal }) {
  const { data } = await apiClient.get<{ id: string; title: string }[]>(
    '/crm/admin/class-templates',
    { signal }
  )
  return requireList(data)
}

const OFFER_PHOTOS_ENDPOINT = `${CRM_ADMIN_DIRECTORY_ENDPOINT}/offer-photos`

export async function listOfferPhotos(signal: AbortSignal) {
  const { data } = await apiClient.get<LibraryPhoto[]>(OFFER_PHOTOS_ENDPOINT, {
    signal,
  })
  return requireList(data)
}

export async function getOfferPhoto(
  id: string,
  size: 'thumb' | 'full',
  signal: AbortSignal
) {
  const { data } = await apiClient.get<Blob>(
    `${OFFER_PHOTOS_ENDPOINT}/${encodeURIComponent(id)}/${size}`,
    { responseType: 'blob', signal }
  )
  if (!data.size || data.type !== 'image/webp')
    throw Error('Photo unavailable.')
  return data
}

function offerPath(id: string) {
  return `${CRM_ADMIN_DIRECTORY_ENDPOINT}/listings/${encodeURIComponent(id)}/offers`
}
export async function discoverOffers(id: string) {
  return (
    await apiClient.post<Discovery>(offerPath(id) + '/find', null, {
      timeout: 85000,
    })
  ).data
}
export async function extractAnnouncement(id: string, url: string) {
  return (
    await apiClient.post<string>(
      offerPath(id) + '/extract',
      { url },
      { timeout: 65000 }
    )
  ).data
}
export async function prepareOffer(id: string, { kind, passage }: Source) {
  return (
    await apiClient.post<Prepared>(
      offerPath(id) + '/prepare',
      { kind, passage, confirmed_single_edition: true },
      { timeout: 135000 }
    )
  ).data
}

export async function offerOptions(id: string, q: string, signal: AbortSignal) {
  return (
    await apiClient.get<{
      teachers: import('@/types/directory-offer').Teacher[]
      venues: import('@/types/directory-offer').Venue[]
    }>(offerPath(id) + '/options', { params: { q }, signal })
  ).data
}

export async function listOffers(id: string, signal: AbortSignal) {
  return (await apiClient.get<Published[]>(offerPath(id), { signal })).data
}
export async function readOffer(id: string, item: Published): Promise<Work> {
  const { data } = await apiClient.get<
    Pick<
      Work,
      | 'event_id'
      | 'revision'
      | 'facts'
      | 'teacher'
      | 'local_time'
      | 'gallery'
      | 'venue'
    >
  >(offerPath(id) + '/' + item.id)
  return {
    ...data,
    request_id: crypto.randomUUID(),
    source: { url: '', passage: '', kind: item.kind },
    timezone: 'Europe/Warsaw',
    venue: data.venue ?? { city: '', address_line1: '', title: '' },
  }
}
export async function setRetreatAvailability(id: string, item: Published) {
  return (
    await apiClient.post<Published>(
      offerPath(id) + '/' + item.id + '/availability',
      {
        revision: item.revision,
        is_sold_out: !item.is_sold_out,
        restore_public_page: !item.public,
      }
    )
  ).data
}
export async function withdrawOffer(id: string, item: Published) {
  return (
    await apiClient.post<Published>(
      offerPath(id) + '/' + item.id + '/withdraw',
      null,
      { params: { revision: item.revision } }
    )
  ).data
}
export async function publicationStatus(id: string, work: Work) {
  if (work.event_id) {
    const result = (await apiClient.get<Published[]>(offerPath(id))).data.find(
      (item) => item.id === work.event_id
    )
    if (!result || result.revision !== work.revision)
      throw Error('Refresh to inspect the changed record.')
    return null
  }
  return (
    await apiClient.get<Published | null>(
      offerPath(id) + '/status/' + work.request_id
    )
  ).data
}
function reviewBody(work: Work) {
  const body = new FormData()
  function photo({ file, id, digest, source_digest }: Photo) {
    if (file) body.append('files', file)
    return { id, digest, source_digest }
  }
  const { teacher, venue, facts } = work
  const selected = facts.kind === 'retreat' || facts.is_onsite
  body.append(
    'data',
    JSON.stringify({
      request_id: work.request_id,
      event_id: work.event_id,
      revision: work.revision,
      confirmed: true,
      cancelled: work.source.cancelled ?? false,
      timezone: work.timezone,
      local_time: work.local_time || undefined,
      facts,
      venue: selected ? (venue.id ? { id: venue.id } : venue) : null,
      gallery: work.gallery.map(photo),
      teacher: teacher.id
        ? { id: teacher.id }
        : { ...teacher, portrait: teacher.portrait && photo(teacher.portrait) },
    })
  )
  return body
}
export async function previewOffer(id: string, work: Work) {
  return (
    await apiClient.post<Preview>(
      offerPath(id) + '/preview',
      reviewBody(work),
      { timeout: 60000 }
    )
  ).data
}
export async function publishOffer(id: string, work: Work, token: string) {
  const body = reviewBody(work)
  body.append('token', token)
  return (
    await apiClient.post<Published>(offerPath(id) + '/publish', body, {
      timeout: 150000,
    })
  ).data
}

export async function sendOfferEmail(
  id: string,
  item: Published
): Promise<void> {
  if (!useAuthStore.getState().auth.accessToken) return
  // No redirect replay or HTTP error interception for this one-shot action.
  await apiClient.post(
    offerPath(id) + '/' + encodeURIComponent(item.id) + '/send-email',
    undefined,
    {
      params: { revision: item.revision },
      adapter: 'fetch',
      fetchOptions: { redirect: 'error' },
      validateStatus: () => true,
      timeout: 120000,
    }
  )
}

export async function checkDirectoryOrganizer(payload: DirectoryOrganizer) {
  const { data } = await apiClient.post<OrganizerCheck>(
    CRM_ADMIN_DIRECTORY_ENDPOINT + '/listings/check',
    payload
  )
  return data
}
export async function createDirectoryOrganizer(payload: DirectoryOrganizer) {
  const { data } = await apiClient.post<DirectoryListingDetail>(
    CRM_ADMIN_DIRECTORY_ENDPOINT + '/listings',
    payload
  )
  return data
}
