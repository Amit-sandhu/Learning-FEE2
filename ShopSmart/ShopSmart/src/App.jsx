import { useEffect, useState, useRef } from 'react';
import logo_img from "/home/amit/Documents/learning_fee2/ShopSmart/ShopSmart/src/assets/logo.png";
import './App.css';

function ProductCard({ product, onViewDetails }) {
  return (
    <div className="product-card" onClick={function () { onViewDetails(product.id); }}>
      <img src={product.thumbnail} alt={product.title} />
      <div className="product-info">

        <span className="category">
          {product.category}
        </span>
        <h4>{product.title}</h4>

        <div className="rating">
          {product.rating}
          ({product.stock} in stock)
        </div>
        <div className="price-row">
          <span className="price">₹{product.price}</span>
        </div>
      </div>
    </div>
  );
}

function ProductList({ category, search, sortBy, order, onViewDetails }) {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const limit = 12;

  useEffect(function () {
    let mounted = true;
    const skip = (page - 1) * limit;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ limit: limit.toString(), skip: skip.toString() });
    let url = 'https://dummyjson.com/products';

    if (category && category !== 'all') {
      url = 'https://dummyjson.com/products/category/' + category;
    } else if (search) {
      url = 'https://dummyjson.com/products/search';
      params.append('q', search);
    }

    if (sortBy) {
      params.append('sortBy', sortBy);
      params.append('order', order);
    }

    fetch(url + '?' + params.toString())
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (mounted) {
          setProducts(data.products || []);
          setTotal(data.total || 0);
          setLoading(false);
        }
      })
      .catch(function () {
        if (mounted) {
          setError('Failed to load');
          setLoading(false);
        }
      });

    return function () {
      mounted = false;
    };
  }, [category, search, sortBy, order, page]);

  if (loading && products.length === 0) {
    return <div className="loading">Loading...</div>;
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  if (products.length === 0) {
    return <div className="no-products">No products found</div>;
  }

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="products-grid">
        {products.map(function (p) {
          return (
            <ProductCard
              key={p.id}
              product={p}
              onViewDetails={onViewDetails}
            />
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={function () { setPage(function (p) { return Math.max(1, p - 1); }); }}
            disabled={page === 1}
          >
            Prev
          </button>
          <span>Page {page} of {totalPages}</span>
          <button
            onClick={function () { setPage(function (p) { return Math.min(totalPages, p + 1); }); }}
            disabled={page === totalPages}
          >
            Next
          </button>
        </div>
      )}

      <p className="product-count">
        Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} products
      </p>
    </div>
  );
}

function ProductDetail({ productId, onClose }) {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);

  useEffect(function () {
    let mounted = true;
    fetch('https://dummyjson.com/products/' + productId)
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (mounted) {
          setProduct(data);
          setLoading(false);
        }
      });
    return function () {
      mounted = false;
    };
  }, [productId]);

  if (loading || !product) {
    return (
      <div className="modal-backdrop">
        <div className="modal">Loading...</div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={function (e) { e.stopPropagation(); }}>
        <div className="modal-content">
          <div className="modal-gallery">
            <img src={product.images[0] || product.thumbnail} alt={product.title} />
          </div>
          <div className="modal-info">
            <span className="category">{product.category}</span>
            <h2>{product.title}</h2>
            <p>{product.description}</p>
            <div className="modal-meta">
              <p>Brand: {product.brand}</p>
              <p>Stock: {product.stock}</p>
            </div>
            <div className="modal-price">
              ₹{product.price}
              {product.discountPercentage > 0 && (
                <span className="discount">{product.discountPercentage}% OFF</span>
              )}
            </div>
            <div className="qty-selector">
              <label>Qty: </label>
              <button onClick={function () { setQty(Math.max(1, qty - 1)); }}>
                -
              </button>
              <input
                type="number"
                value={qty}
                onChange={function (e) { setQty(Math.max(1, +e.target.value)); }}
                min="1"
                max={product.stock}
              />
              <button onClick={function () { setQty(Math.min(product.stock, qty + 1)); }}>
                +
              </button>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('title');
  const [order, setOrder] = useState('asc');
  const [categories, setCategories] = useState([]);
  const [productId, setProductId] = useState(null);
  const [loadingCats, setLoadingCats] = useState(true);
  const searchRef = useRef(search);

  useEffect(function () {
    fetch('https://dummyjson.com/products/categories')
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        setCategories(data);
        setLoadingCats(false);
      });
  }, []);

  useEffect(function () {
    const t = setTimeout(function () {
      setDebouncedSearch(search);
    }, 300);
    return function () {
      clearTimeout(t);
    };
  }, [search]);

  return (
    <div className="app">
      <header className="header">
	<div id = "logo">
	<img id = "logo_image" src = {logo_img} alt="logo"></img>
        {/*<h1>ShopSmart</h1>*/}
	</div>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={function (e) { setSearch(e.target.value); }}
          />
        </div>
      </header>
      <div className="main">
        <div className="controls">

          {!loadingCats && (
            <select
              value={category}
              onChange={function (e) { setCategory(e.target.value); }}
            >
              <option value="all">All Categories</option>
              {categories.map(function (c) {
                return (
                  <option key={c.slug || c.name} value={c.slug || c.name}>
                    {c.name}
                  </option>
                );
              })}
            </select>
          )}

          <select value={sortBy} onChange={function (e) { setSortBy(e.target.value); }}>
            <option value="title">Name</option>
            <option value="price">Price</option>
            <option value="rating">Rating</option>
          </select>

          <select value={order} onChange={function (e) { setOrder(e.target.value); }}>
            <option value="asc">Asc</option>
            <option value="desc">Desc</option>
          </select>
        </div>

        <ProductList
          category={category}
          search={debouncedSearch}
          sortBy={sortBy}
          order={order}
          onViewDetails={setProductId}
        />
      </div>

      {productId && (
        <ProductDetail
          productId={productId}
          onClose={function () { setProductId(null); }}
        />
      )}
    </div>
  );
}

export default App;