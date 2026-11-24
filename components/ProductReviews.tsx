'use client';
import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';
import styles from './ProductReviews.module.css';

export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  userId: string;
  user: { name: string | null; image: string | null };
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' });

export default function ProductReviews({ productId, reviews }: { productId: string; reviews: PublicReview[] }) {
  const { data: session } = useSession();
  const router = useRouter();
  const myId = (session?.user as { id?: string } | undefined)?.id;
  const myReview = myId ? reviews.find((r) => r.userId === myId) : undefined;

  const [rating, setRating] = useState(myReview?.rating ?? 5);
  const [comment, setComment] = useState(myReview?.comment ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const average = reviews.length ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length : 0;
  const rounded = Math.round(average);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, rating, comment }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to submit review');
      setMessage({ text: data.updated ? 'Your review was updated. Thank you!' : 'Thank you for your review!' });
      router.refresh();
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.reviewsContainer}>
      <div className={styles.reviewsHeader}>
        <h2>Customer Reviews</h2>
        <div className={styles.averageRating}>
          <span className={styles.stars} aria-hidden>{'★'.repeat(rounded)}{'☆'.repeat(5 - rounded)}</span>
          <span className={styles.ratingText}>
            {reviews.length ? `${average.toFixed(1)} out of 5 (${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'})` : 'No reviews yet'}
          </span>
        </div>
      </div>

      <div className={styles.writeReview}>
        <h3>{myReview ? 'Update your review' : 'Write a Review'}</h3>
        {session ? (
          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label htmlFor="review-rating">Rating</label>
              <select id="review-rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                <option value={5}>5 - Excellent</option>
                <option value={4}>4 - Good</option>
                <option value={3}>3 - Average</option>
                <option value={2}>2 - Poor</option>
                <option value={1}>1 - Terrible</option>
              </select>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="review-comment">Comment (optional)</label>
              <textarea
                id="review-comment"
                value={comment}
                maxLength={1000}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What did you think about this piece?"
                rows={4}
              />
            </div>
            {message && (
              <p role="status" style={{ color: message.error ? '#c62828' : '#2e7d32', marginBottom: '0.75rem' }}>{message.text}</p>
            )}
            <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
              {isSubmitting ? 'Submitting...' : myReview ? 'Update Review' : 'Submit Review'}
            </button>
          </form>
        ) : (
          <div className={styles.loginPrompt}>
            <p>Sign in to leave a review.</p>
            <button onClick={() => signIn('google')} className={styles.loginBtn}>Sign In with Google</button>
          </div>
        )}
      </div>

      <div className={styles.reviewsList}>
        {reviews.length === 0 ? (
          <p className={styles.noReviews}>No reviews yet. Be the first!</p>
        ) : (
          reviews.map((review) => (
            <div key={review.id} className={styles.reviewCard}>
              <div className={styles.reviewUser}>
                {review.user.image ? (
                  <Image src={review.user.image} alt="" width={40} height={40} className={styles.userAvatar} />
                ) : (
                  <div className={styles.userAvatarPlaceholder}>{review.user.name?.charAt(0) || 'U'}</div>
                )}
                <div>
                  <strong>{review.user.name?.split(' ')[0] || 'Customer'}</strong>
                  <div className={styles.starsSmall}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</div>
                </div>
              </div>
              {review.comment && <p className={styles.reviewComment}>{review.comment}</p>}
              <span className={styles.reviewDate}>{dateFmt.format(new Date(review.createdAt))}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
