# Pustaka Aksara — Security Rules Specification

## 1. Data Invariants
1. **Book Ownership Integrity**: Every `books/{bookId}` record must carry `ownerUid == request.auth.uid` on creation, and `ownerUid` + `createdAt` are immutable across updates.
2. **Stock Log Master Gate**: Every `books/{bookId}/stockLogs/{logId}` entry must reference an existing parent book whose `ownerUid == request.auth.uid`.
3. **PII Isolation**: User contact info (`email`, `phone`, `address`) lives solely in `users/{userId}/private/{docId}`, strictly readable and writable only by `request.auth.uid == userId` or verified admin.
4. **Circulation & Orders Privacy**: `circulationRequests` are readable only by the requester or book owner (`requesterUid == uid || bookOwnerUid == uid`); `orders` are readable only by `buyerUid == uid` or verified admin.
5. **Terminal State Locking**: Once a `circulationRequests` status reaches `Selesai` or `Ditolak`, or an `orders` status reaches `Selesai`, non-admin updates are rejected.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.

## 2. Adversarial Payloads Covered ("Dirty Dozen")
1. **Shadow Field Injection** (`isVerified: true` on `books` create) -> Rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing** (`ownerUid: "other-uid"` on `books` create) -> Rejected by `data.ownerUid == request.auth.uid`.
3. **Unverified Email Write** (`email_verified: false`) -> Rejected by `isVerifiedUser()`.
4. **ID Poisoning** (`bookId` with 500 chars or slashes) -> Rejected by `isValidId(bookId)`.
5. **Client Timestamp Forgery** (`createdAt` set to past/future timestamp) -> Rejected by `incoming().createdAt == request.time`.
6. **Unbounded Array Attack** (`itemTitles` with 500 entries on `orders`) -> Rejected by `itemTitles.size() <= 20`.
7. **PII Cross-Read** (Non-owner reading `users/{otherUid}/private/info`) -> Rejected by `isOwner(userId)`.
8. **Order Scraping (`list` bypass)** (Listing `orders` without `buyerUid == request.auth.uid`) -> Rejected by `allow list: if isSignedIn() && resource.data.buyerUid == request.auth.uid`.
9. **Terminal State Re-open** (Updating `orders/{id}` when `existing().status == 'Selesai'`) -> Rejected by terminal lock.
10. **Stock Log Orphan Write** (Creating `stockLogs` on another user's book) -> Rejected by `get(/databases/.../books/$(bookId)).data.ownerUid == request.auth.uid`.
11. **Value Poisoning on Update** (Updating `stock` to `-5` or `priceIdr` to string) -> Rejected by `isValidBook(incoming())`.
12. **Immutable Owner Tampering** (Changing `ownerUid` during `books` update) -> Rejected by `affectedKeys().hasOnly(...)` and `incoming().ownerUid == existing().ownerUid`.
