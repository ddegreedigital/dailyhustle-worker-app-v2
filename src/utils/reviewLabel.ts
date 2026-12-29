/**
 * How a review campaign reads to workers.
 *  - Open: write your own review.
 *  - Closed: the employer wrote the reviews; each worker gets one to copy.
 *    One review per worker, so "left" is how many reviews are still free.
 */
export interface ReviewTaskLike {
  category?: string;
  review_type?: string;
  review_info?: {
    left?: number;
    reviews?: number;
    one_per_worker?: boolean;
  };
}

export const isClosedReview = (t: ReviewTaskLike | null | undefined): boolean =>
  String(t?.review_type || "").toUpperCase() === "CLOSED";

export function reviewLabel(t: ReviewTaskLike | null | undefined): string | null {
  if (!t || (t.category !== "Review" && !t.review_type)) return null;
  if (!isClosedReview(t)) return "Open · write your own review";
  const i = t.review_info;
  const left =
    i && Number.isFinite(i.left) && Number.isFinite(i.reviews)
      ? ` · ${i.left} of ${i.reviews} left`
      : "";
  return `Closed · copy the review you're given, one per worker${left}`;
}
