import React from 'react';
import { Link } from 'react-router-dom';
import RunwaySection from '../../components/runway/RunwaySection';
import { useCatalog } from '../../hooks/useCatalog';
import { formatPrice } from '../../components/runway/utils';

/**
 * Home: the runway carousel is the first screen; the full catalog sits below it
 * in the same quiet type, so the carousel stays the one bold element.
 */
const Home: React.FC = () => {
  const { catalog, loading } = useCatalog();

  return (
    <>
      <RunwaySection />

      <section
        aria-labelledby="pieces-heading"
        className="border-0 border-t border-solid border-[#e6dfd8] bg-canvas px-5 pb-24 pt-14 font-rw text-[#141413] min-[750px]:px-14 min-[750px]:pt-20"
      >
        <div className="mb-10 flex items-baseline justify-between gap-6">
          <h2 id="pieces-heading" className="m-0 font-serif text-[30px] font-normal leading-[1.1] tracking-[-0.02em] min-[750px]:text-[48px]">
            The pieces
          </h2>
          <Link to="/products" className="text-[13px] text-[#141413] underline decoration-[#e6dfd8] underline-offset-4 hover:decoration-[#141413]">
            Search and filter
          </Link>
        </div>

        {loading ? (
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-10 p-0 min-[750px]:grid-cols-4 min-[750px]:gap-x-6" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i}>
                <div className="aspect-[4/5] bg-[#efe9de]" />
                <div className="mt-4 h-3 w-2/3 bg-[#efe9de]" />
              </li>
            ))}
          </ul>
        ) : catalog.length === 0 ? (
          <p className="m-0 max-w-[46ch] text-[13px] leading-relaxed text-[#6c6a64]">
            The catalog didn’t load. Check that the product service is running, then refresh the page.
          </p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-12 p-0 min-[750px]:grid-cols-3 min-[750px]:gap-x-6 min-[1100px]:grid-cols-4">
            {catalog.map(product => (
              <li key={product.id}>
                <Link to={`/products/${product.id}`} className="group block text-[#141413] no-underline">
                  <div className="aspect-[4/5] overflow-hidden bg-[#efe9de]">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="block h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                  <p className="m-0 mt-4 text-[11px] text-[#6c6a64]">{product.category}</p>
                  <p className="m-0 mt-1 text-[13px] font-medium leading-snug group-hover:underline group-hover:underline-offset-4">{product.name}</p>
                  <p className="m-0 mt-1.5 text-[12px] tabular-nums">
                    {formatPrice(product.price)}
                    {product.originalPrice && product.originalPrice > product.price && (
                      <s className="ml-2 text-[#6c6a64]">{formatPrice(product.originalPrice)}</s>
                    )}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

export default Home;
