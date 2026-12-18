export type UserRole = 'customer' | 'seller' | 'agent' | 'admin';

export interface Shop {
  id: number;
  owner_user_id: number;
  shop_name: string;
  slug: string;
  description?: string | null;
  category: string;
  city: string;
  subcity_region?: string | null;
  pickup_address?: string;
  contact_phone?: string | null;
  logo_url?: string | null;
  is_verified: number;
  status: 'active' | 'paused' | 'suspended';
  payout_method?: 'Telebirr' | 'CBE';
  payout_account_number?: string | null;
  payout_account_name?: string | null;
  moderation_note?: string | null;
  moderated_at?: string | null;
  created_at?: string;
  owner_name?: string | null;
  owner_role?: UserRole;
  product_count?: number;
  min_moq?: number;
  min_price?: number;
  max_price?: number;
  order_count?: number;
}

export interface User {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
  role: UserRole;
  region?: string | null;
  pickup_address?: string | null;
  is_online?: number;
  status?: string;
  auth_provider?: 'local' | 'google' | 'firebase' | string | null;
  avatar_url?: string | null;
  shop?: Shop | null;
}

export interface BulkDiscount {
  id?: number;
  min_qty: number;
  max_qty: number | null;
  discount_percent: number;
}

export interface Product {
  id: number;
  seller_id: number;
  shop_id?: number | null;
  shop_name?: string | null;
  shop_slug?: string | null;
  shop_logo?: string | null;
  shop_city?: string | null;
  shop_subcity?: string | null;
  shop_verified?: number;
  seller_name?: string;
  seller_role?: UserRole;
  name_en: string;
  name_am?: string | null;
  description_en: string;
  description_am?: string | null;
  base_price: number;
  stock_qty: number;
  moq?: number;
  unit_label?: string;
  lead_time_days?: number;
  supply_ability?: string | null;
  condition: string;
  category: string;
  main_image: string;
  gallery_images: string[];
  tiktok_url?: string | null;
  delivery_type: 'platform' | 'free' | 'custom' | 'cod_only';
  custom_delivery_fee: number | null;
  is_active: number;
  discounts: BulkDiscount[];
}

export interface CartItem {
  cart_id: number;
  quantity: number;
  product_id: number;
  name_en: string;
  name_am?: string | null;
  base_price: number;
  unit_price: number;
  discount_percent: number;
  moq?: number;
  unit_label?: string;
  quoted_unit_price?: number | null;
  rfq_quote_id?: number | null;
  main_image: string;
  stock_qty: number;
  condition: string;
  category: string;
  delivery_type: 'platform' | 'free' | 'custom' | 'cod_only';
  custom_delivery_fee: number | null;
  seller_id: number;
  seller_name: string;
  seller_role: UserRole;
}

export interface Address {
  id: number;
  user_id: number;
  label: string;
  full_name: string;
  phone_number: string;
  destination_type: 'addis_ababa' | 'outside_addis';
  city: string;
  subcity_region: string | null;
  woreda: string | null;
  specific_address: string;
  landmark: string | null;
  postal_code: string | null;
  is_default: number;
}

export interface DeliveryEvent {
  id: number;
  order_item_id: number;
  order_id: number;
  actor_role: string;
  actor_name: string;
  event_type: string;
  message: string;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  main_image: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  price_at_purchase: number;
  delivery_handler: 'platform' | 'seller';
  delivery_fee: number;
  delivery_region: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS';
  item_status: string;
  secret_code: string | null;
  buyer_accepted: number;
  tracking_number: string | null;
  carrier_name: string | null;
  estimated_days: string | null;
  pickup_source?: 'hub' | 'seller';
  seller_pickup_address?: string | null;
  seller_pickup_note?: string | null;
  packed_at?: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  delivery_id?: number | null;
  agent_id?: number | null;
  delivery_status?: string | null;
  agent_name?: string | null;
  agent_phone?: string | null;
  seller_name?: string | null;
  escrow_status?: 'held' | 'ready_for_payout' | 'paid' | 'refunded' | null;
  payout_reference?: string | null;
  released_at?: string | null;
  events?: DeliveryEvent[];
}

export interface Order {
  id: number;
  user_id: number;
  address_id: number;
  items_total: number;
  delivery_total: number;
  total_amount: number;
  payment_method: 'COD' | 'Telebirr' | 'CBE';
  payment_status: string;
  payment_reference: string | null;
  proof_image: string | null;
  rejection_proof_image?: string | null;
  status: string;
  created_at: string;
  city?: string;
  subcity_region?: string | null;
  specific_address?: string;
  address_label?: string;
  buyer_name?: string;
  buyer_phone?: string;
  buyer_phone_masked?: string;
  privacy_protected?: boolean;
  has_proof?: boolean;
  proof_sha256_short?: string | null;
  duplicate_reference_orders?: number[];
  duplicate_proof_orders?: number[];
  verified_by_admin_name?: string | null;
  verified_at?: string | null;
  verification_note?: string | null;
  items: OrderItem[];
  sms_logs?: SmsLogRow[];
}

export interface AgentDelivery {
  delivery_id: number;
  order_item_id: number;
  order_id: number;
  delivery_fee: number;
  delivery_status: string;
  agent_submitted_code: string | null;
  failed_code_attempts: number;
  reject_reason: string | null;
  reject_note: string | null;
  item_status: string;
  delivery_region: string;
  buyer_accepted: number;
  product_name: string;
  main_image: string;
  quantity: number;
  price_at_purchase: number;
  payment_method: 'COD' | 'Telebirr' | 'CBE';
  payment_status: string;
  collect_amount: number;
  buyer_name: string;
  buyer_phone: string;
  city: string;
  subcity_region: string | null;
  specific_address: string;
  landmark: string | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  on_the_way_at: string | null;
  approved_at: string | null;
  pickup_source?: 'hub' | 'seller';
  seller_name?: string | null;
  seller_phone?: string | null;
  seller_pickup_address?: string | null;
  seller_pickup_note?: string | null;
}

export interface DeliveryReport {
  id: number;
  order_item_id: number;
  delivery_id: number | null;
  agent_id: number;
  agent_name: string;
  agent_phone: string;
  order_id: number;
  product_name: string;
  buyer_name: string;
  buyer_phone: string;
  reason: string;
  note: string | null;
  resolved: number;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface AdminDeliveryRow {
  delivery_id: number;
  order_item_id: number;
  order_id: number;
  agent_id: number | null;
  agent_name: string | null;
  agent_phone: string | null;
  delivery_fee: number;
  delivery_status: string;
  item_status: string;
  delivery_region: string;
  secret_code: string | null;
  agent_submitted_code: string | null;
  failed_code_attempts: number;
  product_name: string;
  buyer_name: string;
  buyer_phone: string;
  city: string;
  subcity_region: string | null;
  specific_address: string;
  created_at: string;
  approved_at: string | null;
  pickup_source?: 'hub' | 'seller';
  seller_name?: string | null;
  seller_pickup_address?: string | null;
}

export interface UnassignedItemRow {
  order_item_id: number;
  order_id: number;
  quantity: number;
  price_at_purchase: number;
  delivery_fee: number;
  delivery_region: string;
  item_status: string;
  product_name: string;
  buyer_name: string;
  buyer_phone: string;
  city: string;
  subcity_region: string | null;
  specific_address: string;
  created_at: string;
  payment_status: string;
  pickup_source?: 'hub' | 'seller';
  seller_name?: string | null;
  seller_pickup_address?: string | null;
}

export interface AgentSummary {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  region: string | null;
  is_online: number;
  status: string;
  active_count: number;
  delivered_count: number;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  body: string;
  category: string;
  is_read: number;
  link_tab: string | null;
  created_at: string;
}

export type ChatRolePreset = 'advisor' | 'logistics' | 'research' | 'fast';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  searchUsed?: boolean;
  sources?: GroundingSource[];
  searchQueries?: string[];
  error?: boolean;
  retryPayload?: {
    text: string;
    preset: ChatRolePreset;
    search: boolean;
  };
}

export interface SellerAnalyticsDayPoint {
  date: string;
  label: string;
  sales_etb: number;
  delivered_etb: number;
  pending_etb: number;
  total_orders: number;
  pending_orders: number;
  need_to_pack: number;
  awaiting_payment: number;
  in_fleet: number;
  delivered_orders: number;
  cancelled_orders: number;
  units_sold: number;
}

export interface SellerAnalyticsStatusRow {
  key: 'awaiting_payment' | 'waiting_seller_shipment' | 'in_fleet' | 'delivered' | 'cancelled';
  label: string;
  count: number;
  revenue_etb: number;
}

export interface SellerAnalyticsPaymentRow {
  method: 'Telebirr' | 'CBE' | 'COD';
  orders: number;
  revenue_etb: number;
}

export interface SellerAnalyticsTopProduct {
  product_id: number;
  name_en: string;
  name_am?: string;
  category: string;
  stock_qty: number;
  units_sold: number;
  pending_units: number;
  order_count: number;
  revenue_etb: number;
}

export interface SellerAnalyticsResponse {
  days: number;
  start_date: string;
  end_date: string;
  summary: {
    gross_sales: number;
    delivered_revenue: number;
    pending_escrow_revenue: number;
    total_orders: number;
    pending_orders_count: number;
    awaiting_payment_count: number;
    need_to_pack_count: number;
    in_fleet_count: number;
    delivered_count: number;
    cancelled_count: number;
    units_sold: number;
    avg_order_value: number;
    fulfillment_rate: number;
    all_time_orders: number;
    active_products_count: number;
    low_stock_count: number;
  };
  daily_series: SellerAnalyticsDayPoint[];
  status_breakdown: SellerAnalyticsStatusRow[];
  payment_breakdown: SellerAnalyticsPaymentRow[];
  top_products: SellerAnalyticsTopProduct[];
}

export interface EscrowAccountsConfig {
  telebirr_number: string;
  telebirr_name: string;
  cbe_account: string;
  cbe_name: string;
  platform_fee_percent?: number;
}

export interface SellerPayoutRow {
  id: number;
  order_item_id: number;
  order_id: number;
  seller_id: number;
  shop_id: number | null;
  shop_name?: string | null;
  seller_name?: string | null;
  seller_phone?: string | null;
  buyer_name?: string | null;
  product_name: string;
  main_image?: string | null;
  quantity: number;
  price_at_purchase?: number;
  item_status: string;
  gross_amount: number;
  platform_fee: number;
  net_payout_amount: number;
  buyer_payment_method: 'Telebirr' | 'CBE' | 'COD';
  buyer_payment_reference: string | null;
  escrow_status: 'held' | 'ready_for_payout' | 'paid' | 'refunded';
  payout_method: 'Telebirr' | 'CBE' | null;
  payout_account: string | null;
  payout_account_name: string | null;
  shop_payout_method?: 'Telebirr' | 'CBE' | null;
  shop_payout_account_number?: string | null;
  shop_payout_account_name?: string | null;
  payout_reference: string | null;
  payout_note: string | null;
  released_by_name?: string | null;
  released_at: string | null;
  created_at: string;
}

export interface SellerPayoutsResponse {
  payout_account: {
    payout_method: 'Telebirr' | 'CBE' | null;
    payout_account_number: string | null;
    payout_account_name: string | null;
  };
  summary: {
    held_amount: number;
    held_count: number;
    ready_amount: number;
    ready_count: number;
    paid_amount: number;
    paid_count: number;
    refunded_amount: number;
  };
  payouts: SellerPayoutRow[];
}

export interface AdminEscrowResponse {
  accounts: EscrowAccountsConfig;
  summary: {
    held_amount: number;
    held_count: number;
    ready_amount: number;
    ready_count: number;
    paid_amount: number;
    paid_count: number;
    refunded_amount: number;
  };
  payouts: SellerPayoutRow[];
}

export interface AdminShopRow {
  id: number;
  owner_user_id: number;
  shop_name: string;
  slug: string;
  description: string | null;
  category: string;
  city: string;
  subcity_region: string | null;
  pickup_address: string;
  contact_phone: string | null;
  logo_url: string | null;
  is_verified: number;
  status: 'active' | 'paused' | 'suspended';
  payout_method: 'Telebirr' | 'CBE' | null;
  payout_account_number: string | null;
  payout_account_name: string | null;
  moderation_note: string | null;
  moderated_by_name: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string | null;
  owner_role: UserRole;
  owner_status: string;
  product_count: number;
  active_product_count: number;
  order_count: number;
  gross_sales_etb: number;
  held_escrow_etb: number;
  ready_escrow_etb: number;
  open_bypass_reports?: number;
}

export interface AdminShopProductRow {
  id: number;
  name_en: string;
  name_am: string | null;
  category: string;
  condition: string;
  base_price: number;
  stock_qty: number;
  main_image: string;
  delivery_type: 'platform' | 'free' | 'custom' | 'cod_only';
  is_active: number;
  created_at: string;
}

export interface AdminShopsResponse {
  summary: {
    total_shops: number;
    active_shops: number;
    verified_shops: number;
    unverified_shops: number;
    paused_shops: number;
    suspended_shops: number;
  };
  shops: AdminShopRow[];
}

export interface SmsLogRow {
  id: number;
  recipient_phone: string;
  recipient_role: 'customer' | 'admin' | 'seller' | 'agent' | 'test';
  user_id: number | null;
  order_id: number | null;
  event_type: string;
  message: string;
  provider: string;
  status: 'queued' | 'sent' | 'logged_only' | 'failed';
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface SmsConfig {
  sms_enabled: boolean;
  sms_admin_phones: string;
  sms_notify_admin_on_order: boolean;
  sms_notify_buyer_on_order: boolean;
  sms_notify_buyer_on_status: boolean;
  sms_notify_seller_on_order: boolean;
  gateway_provider: 'afromessage' | 'geezsms' | 'twilio' | 'outbox';
  gateway_configured: boolean;
  gateway_label: string;
  fallback_admin_phones: string[];
}

export interface AdminSmsResponse {
  config: SmsConfig;
  summary: {
    total: number;
    sent: number;
    logged_only: number;
    failed: number;
  };
  logs: SmsLogRow[];
}

export interface AdminSmsBroadcastResponse {
  success: boolean;
  total_valid: number;
  sent: number;
  logged_only: number;
  failed: number;
  invalid_phones: string[];
  logs: SmsLogRow[];
}

export interface RfqQuote {
  id: number;
  rfq_id: number;
  seller_id: number;
  shop_id: number | null;
  product_id: number | null;
  product_name?: string | null;
  product_image?: string | null;
  seller_name?: string;
  shop_name?: string | null;
  shop_city?: string | null;
  shop_verified?: number;
  quoted_unit_price: number;
  moq: number;
  lead_time_days: number;
  note?: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface RfqItem {
  id: number;
  buyer_id: number;
  buyer_name?: string;
  title: string;
  category: string;
  quantity: number;
  unit_label: string;
  target_unit_price: number | null;
  destination_city: string;
  details: string;
  status: 'open' | 'quoted' | 'accepted' | 'closed';
  created_at: string;
  updated_at: string;
  quote_count?: number;
  my_quote?: RfqQuote | null;
  quotes?: RfqQuote[];
}

export interface InquiryMessage {
  id: number;
  inquiry_id: number;
  sender_id: number;
  sender_name: string;
  sender_role: UserRole;
  message: string;
  created_at: string;
}

export interface SupplierInquiry {
  id: number;
  buyer_id: number;
  buyer_name: string;
  seller_id: number;
  seller_name: string;
  shop_name?: string | null;
  shop_city?: string | null;
  shop_verified?: number;
  product_id: number | null;
  product_name?: string | null;
  product_image?: string | null;
  rfq_id: number | null;
  subject: string;
  status: 'open' | 'closed';
  created_at: string;
  updated_at: string;
  messages: InquiryMessage[];
}

export interface BypassReportRow {
  id: number;
  source: 'user_report' | 'auto_blocked';
  reporter_user_id: number | null;
  reported_user_id: number | null;
  shop_id: number | null;
  inquiry_id: number | null;
  rfq_id: number | null;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  admin_note: string | null;
  resolved_by: number | null;
  resolved_at: string | null;
  created_at: string;
  reporter_name?: string | null;
  reporter_role?: UserRole | null;
  reported_name?: string | null;
  reported_phone?: string | null;
  reported_role?: UserRole | null;
  shop_name?: string | null;
  shop_status?: 'active' | 'paused' | 'suspended' | null;
  resolver_name?: string | null;
}

export interface AdminBypassReportsResponse {
  summary: {
    total: number;
    open: number;
    auto_blocked: number;
    user_reports: number;
  };
  reports: BypassReportRow[];
}

export interface TelegramMeResponse {
  linked: boolean;
  telegram_username: string | null;
  bot_configured: boolean;
  bot_username: string | null;
  telegram_enabled: boolean;
}

export interface TelegramLinkTokenResponse {
  success: boolean;
  token: string;
  bot_configured: boolean;
  bot_username: string | null;
  deep_link: string | null;
}

export interface TelegramConfig {
  telegram_enabled: boolean;
  telegram_admin_chat_id: string;
  telegram_notify_admin_orders: boolean;
  telegram_notify_buyer_updates: boolean;
  telegram_notify_seller_updates: boolean;
  bot_configured: boolean;
  bot_username: string | null;
}

export interface TelegramLogRow {
  id: number;
  chat_id: string;
  recipient_role: 'customer' | 'admin' | 'seller' | 'agent' | 'test';
  user_id: number | null;
  order_id: number | null;
  event_type: string;
  message: string;
  status: 'sent' | 'logged_only' | 'failed';
  error_message: string | null;
  created_at: string;
}

export interface AdminTelegramResponse {
  config: TelegramConfig;
  linked_users_count: number;
  summary: {
    total: number;
    sent: number;
    logged_only: number;
    failed: number;
  };
  logs: TelegramLogRow[];
}

export interface PaymentAuditLog {
  id: number;
  order_id: number;
  actor_user_id: number | null;
  actor_name: string;
  actor_role: string;
  action: 'submitted' | 'proof_viewed' | 'approved' | 'rejected' | 'refunded';
  payment_method: string;
  payment_reference: string | null;
  amount_etb: number;
  note: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface AdminOrderAuditResponse {
  order: {
    id: number;
    payment_method: string;
    payment_status: string;
    payment_reference: string | null;
    total_amount: number;
    proof_image: string | null;
    rejection_proof_image?: string | null;
    proof_sha256_short: string | null;
    verified_at: string | null;
    verification_note: string | null;
    verified_by_admin_name: string | null;
  };
  logs: PaymentAuditLog[];
}

export interface AdminOrderRow extends Order {
  buyer_email?: string | null;
}

export interface AdminOrdersResponse {
  summary: {
    total_orders: number;
    active_orders: number;
    delivered_orders: number;
    cancelled_orders: number;
    pending_verification_count: number;
    gross_gmv_etb: number;
  };
  orders: AdminOrderRow[];
}

export interface AdminUserRow {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  region: string | null;
  pickup_address: string | null;
  is_online: number;
  status: 'active' | 'suspended' | 'inactive';
  suspend_reason: string | null;
  auth_provider: string | null;
  telegram_username: string | null;
  telegram_linked: number;
  created_at: string;
  shop_id: number | null;
  shop_name: string | null;
  shop_status: 'active' | 'paused' | 'suspended' | null;
  orders_count: number;
}

export interface AdminUsersResponse {
  summary: {
    total: number;
    admins: number;
    sellers: number;
    agents: number;
    customers: number;
    suspended: number;
    telegram_linked: number;
  };
  users: AdminUserRow[];
}

export interface AdminTradeResponse {
  summary: {
    total_rfqs: number;
    open_rfqs: number;
    accepted_rfqs: number;
    total_inquiries: number;
    open_inquiries: number;
  };
  rfqs: Array<RfqItem & { buyer_phone?: string | null }>;
  inquiries: SupplierInquiry[];
}

export interface MisaFoodItem {
  id: string;
  name_en: string;
  name_am: string;
  description: string;
  price_etb: number;
  tag: string;
  image_key: 'mesob' | 'shiro' | 'beyaynetu';
}

export interface MisaWalletMetrics {
  remaining_days: number;
  remaining_etb: number;
  green_percent: number;
  red_percent: number;
  card_state: 'green_full' | 'green_partial' | 'red_empty';
}

export interface MisaTeamMember extends MisaWalletMetrics {
  id: number;
  team_id: number;
  slot_number: number;
  user_id: number | null;
  member_name: string;
  phone: string | null;
  wallet_card_code: string;
  lat: number;
  lng: number;
  distance_meters: number;
  preferred_food_id: string;
  paid_days: number;
  used_days: number;
  equb_contributions: number;
  is_creator: number;
  created_at: string;
}

export interface MisaWalletTransaction {
  id: number;
  team_id: number;
  member_id: number | null;
  actor_name: string;
  tx_type: 'topup_all' | 'equb_turn' | 'member_topup' | 'daily_order' | 'free_reward';
  days_delta: number;
  amount_etb: number;
  payment_method: string;
  payment_reference: string | null;
  note: string | null;
  created_at: string;
}

export interface MisaOrderItemEntry {
  member_id?: number;
  slot_number: number;
  member_name: string;
  food_id: string;
  food_name_en: string;
  food_name_am: string;
  price_etb: number;
}

export interface MisaOrder {
  id: number;
  team_id: number;
  order_code: string;
  day_number: number;
  service_mode: 'mesob' | 'separate';
  items: MisaOrderItemEntry[];
  member_count: number;
  total_etb: number;
  is_free_reward: number;
  delivery_to_name: string;
  delivery_location: string;
  status: string;
  created_at: string;
}

export interface MisaTeamLookup {
  id: number;
  team_code: string;
  team_name: string;
  creator_name: string;
  location_name: string;
  base_lat: number;
  base_lng: number;
  service_mode: 'mesob' | 'separate';
  payment_mode: 'single_payer' | 'equb';
  plan_days: number;
  member_count: number;
  max_members: number;
}

export interface MisaTeam {
  id: number;
  team_code: string;
  team_name: string;
  creator_user_id: number;
  creator_name: string;
  location_name: string;
  base_lat: number;
  base_lng: number;
  service_mode: 'mesob' | 'separate';
  payment_mode: 'single_payer' | 'equb';
  plan_days: number;
  paid_days: number;
  used_days: number;
  streak_days: number;
  free_meals_unlocked: number;
  free_meals_claimed: number;
  equb_round: number;
  created_at: string;
  available_free_meals: number;
  wallet_card: MisaWalletMetrics & {
    total_team_remaining_etb: number;
  };
  members: MisaTeamMember[];
  transactions: MisaWalletTransaction[];
  orders: MisaOrder[];
}
