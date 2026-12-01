'use client';

import Image from 'next/image';
import { ProductVideoField, PRODUCT_VIDEO_BUCKET, uploadProductVideo } from '../../ProductVideoField';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../../../lib/supabase/client';
import {
  MAX_ADDITIONAL_PRODUCT_PHOTOS,
  removeMarketplaceProductPhotos,
  uploadMarketplaceProductPhoto,
} from '../../../../../lib/marketplace/product-photos';
import { validateProductListingDetails } from '../../../../../lib/marketplace/product-listing-validation';

const marketplacePhotoLoader = ({ src }: { src: string }) => src;

type Category = {
  id: string;
  name: string;
  parent_id: string | null;
};

type Seller = {
  id: string;
  seller_id: string;
  shop_name: string;
  status: string;
};

export default function AddProductPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [seller, setSeller] = useState<Seller | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviewUrls, setGalleryPreviewUrls] = useState<string[]>([]);
  const [galleryInputKey, setGalleryInputKey] = useState(0);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    category_id: '',
    image_url: '',
    external_url: '',
    description: '',
    brand: '',
    unit: '',
    weight: '',
    mrp: '',
    selling_price: '',
    tax_percent: '0',
    minimum_order_quantity: '1',
    maximum_order_quantity: '',
    delivery_available: true,
  });

  useEffect(() => {
    return () => {
      if (imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    return () => {
      galleryPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [galleryPreviewUrls]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push(
          '/login?account=seller&redirect=%2Fbodhimart%2Fseller%2Fproducts%2Fadd'
        );
        return;
      }

      const [sellerResult, categoryResult] =
        await Promise.all([
          supabase
            .from('marketplace_sellers')
            .select(
              'id, seller_id, shop_name, status'
            )
            .eq('user_id', user.id)
            .maybeSingle(),

          supabase
            .from('marketplace_categories')
            .select('id, name, parent_id')
            .eq('is_active', true)
            .order('name', { ascending: true }),
        ]);

      if (sellerResult.error) {
        throw sellerResult.error;
      }

      if (categoryResult.error) {
        throw categoryResult.error;
      }

      if (!sellerResult.data) {
        setError(
          'Seller profile not found. Please contact BodhiMart administration.'
        );
        return;
      }

      if (sellerResult.data.status !== 'ACTIVE') {
        setError(
          `Your seller account is currently ${sellerResult.data.status}.`
        );
        return;
      }

      setSeller(sellerResult.data);
      setCategories(categoryResult.data || []);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          'Unable to load the product form.'
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    // Loading uses async Supabase requests; state updates happen after those requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  function updateField(
    field: keyof typeof form,
    value: string | boolean
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handlePhotoSelection(file: File | null) {
    setError('');

    if (!file) {
      setImageFile(null);
      setImagePreviewUrl('');
      return;
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP product photo.');
      setImageFile(null);
      setImagePreviewUrl('');
      setPhotoInputKey((current) => current + 1);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Product photos must be 10 MB or smaller.');
      setImageFile(null);
      setImagePreviewUrl('');
      setPhotoInputKey((current) => current + 1);
      return;
    }

    setForm((current) => ({ ...current, image_url: '' }));
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  const coverCount = Number(Boolean(imageFile || form.image_url.trim()));
  const galleryCount = galleryFiles.length;

  function replaceGalleryFiles(files: File[]) {
    setGalleryFiles(files);
    setGalleryPreviewUrls(files.map((file) => URL.createObjectURL(file)));
  }

  function handleGallerySelection(fileList: FileList | null) {
    if (!fileList?.length) return;
    setError('');
    setGalleryInputKey((current) => current + 1);
    const incoming = Array.from(fileList);
    if (incoming.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024)) {
      setError('Choose JPG, PNG, or WebP photos up to 10 MB each.');
      return;
    }
    const files = new Map(galleryFiles.map((file) => [`${file.name}:${file.size}:${file.lastModified}`, file]));
    for (const file of incoming) files.set(`${file.name}:${file.size}:${file.lastModified}`, file);
    if (files.size + coverCount > MAX_ADDITIONAL_PRODUCT_PHOTOS + 1) {
      setError('A product can have up to ten photos, including its cover.');
      return;
    }
    replaceGalleryFiles(Array.from(files.values()));
  }

  function validateForm() {
    const photoCount = galleryFiles.length + Number(Boolean(imageFile || form.image_url.trim()));
    if (photoCount < 5) return 'Add at least five product photos.';
    if (photoCount > 10) return 'Use ten or fewer product photos.';
    if (!form.name.trim()) {
      return 'Product name is required.';
    }

    const listingDetailsError = validateProductListingDetails(
      form.description,
      form.unit
    );
    if (listingDetailsError) return listingDetailsError;

    if (!form.category_id) {
      return 'Please select a category.';
    }

    if (imageFile && imageFile.size > 10 * 1024 * 1024) {
      return 'Product photos must be 10 MB or smaller.';
    }

    if (form.image_url.trim()) {
      try {
        const imageUrl = new URL(form.image_url.trim());
        if (imageUrl.protocol !== 'https:') {
          return 'Product photo links must use HTTPS.';
        }
      } catch {
        return 'Please enter a valid product photo URL.';
      }
    }

    if (form.external_url.trim()) {
      try { const referenceUrl = new URL(form.external_url.trim()); if (referenceUrl.protocol !== 'https:') return 'Product or reference links must use HTTPS.'; }
      catch { return 'Please enter a valid product or reference URL.'; }
    }

    const mrp = Number(form.mrp);
    const sellingPrice = Number(form.selling_price);
    const tax = Number(form.tax_percent);
    const minimumQty = Number(
      form.minimum_order_quantity
    );

    if (!form.mrp || Number.isNaN(mrp) || mrp <= 0) {
      return 'Please enter a valid MRP.';
    }

    if (
      !form.selling_price ||
      Number.isNaN(sellingPrice) ||
      sellingPrice <= 0
    ) {
      return 'Please enter a valid selling price.';
    }

    if (sellingPrice > mrp) {
      return 'Selling price cannot be greater than MRP.';
    }

    if (
      Number.isNaN(tax) ||
      tax < 0 ||
      tax > 100
    ) {
      return 'Tax percentage must be between 0 and 100.';
    }

    if (
      Number.isNaN(minimumQty) ||
      minimumQty <= 0
    ) {
      return 'Minimum order quantity must be greater than 0.';
    }

    if (form.maximum_order_quantity) {
      const maximumQty = Number(
        form.maximum_order_quantity
      );

      if (
        Number.isNaN(maximumQty) ||
        maximumQty < minimumQty
      ) {
        return 'Maximum order quantity must be greater than or equal to minimum quantity.';
      }
    }

    return '';
  }

  async function handleSubmit(
    event: React.FormEvent
  ) {
    event.preventDefault();

    setMessage('');
    setError('');

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!seller) {
      setError('Seller profile is not available.');
      return;
    }

    setSaving(true);
    const uploadedPhotoPaths: string[] = [];
    let uploadedVideoPath: string | null = null;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error(
          'Your session has expired. Please login again.'
        );
      }

      if (videoFile) uploadedVideoPath = await uploadProductVideo(supabase, user.id, videoFile);
      const videoPath = uploadedVideoPath;
      let productImageUrl = form.image_url.trim() || null;

      if (imageFile) {
        const uploadedPhoto = await uploadMarketplaceProductPhoto(
          supabase,
          user.id,
          imageFile
        );
        uploadedPhotoPaths.push(uploadedPhoto.path);
        productImageUrl = uploadedPhoto.publicUrl;
      }

      const galleryUrls: string[] = [];
      for (const file of galleryFiles) {
        const uploadedPhoto = await uploadMarketplaceProductPhoto(
          supabase,
          user.id,
          file
        );
        uploadedPhotoPaths.push(uploadedPhoto.path);
        galleryUrls.push(uploadedPhoto.publicUrl);
      }

      if (!productImageUrl && galleryUrls.length > 0) {
        productImageUrl = galleryUrls.shift() || null;
      }

      const slug =
        form.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') +
        '-' +
        Date.now();

      const { data, error: insertError } =
        await supabase
          .from('marketplace_products')
          .insert({
            sku: form.sku.trim() || null,
            seller_id: seller.id,
            category_id: form.category_id,
            name: form.name.trim(),
            slug,
            image_url: productImageUrl,
            external_url: form.external_url.trim() || null,
            image_gallery: galleryUrls,
            video_path: videoPath,
            description:
              form.description.trim() || null,
            brand: form.brand.trim() || null,
            unit: form.unit.trim() || null,
            weight: form.weight
              ? Number(form.weight)
              : null,
            mrp: Number(form.mrp),
            selling_price: Number(
              form.selling_price
            ),
            tax_percent: Number(
              form.tax_percent || 0
            ),
            minimum_order_quantity: Number(
              form.minimum_order_quantity || 1
            ),
            maximum_order_quantity:
              form.maximum_order_quantity
                ? Number(
                    form.maximum_order_quantity
                  )
                : null,
            delivery_available:
              form.delivery_available,
            created_by: user.id,
          })
          .select(
            'id, product_id, name'
          )
          .single();

      if (insertError) {
        throw insertError;
      }

      uploadedPhotoPaths.length = 0;
      uploadedVideoPath = null;
      setVideoFile(null);

      setMessage(
        `Product created successfully. Product ID: ${data.product_id}`
      );

      setForm({
        name: '',
        sku: '',
        category_id: '',
        image_url: '',
        external_url: '',
        description: '',
        brand: '',
        unit: '',
        weight: '',
        mrp: '',
        selling_price: '',
        tax_percent: '0',
        minimum_order_quantity: '1',
        maximum_order_quantity: '',
        delivery_available: true,
      });
      setImageFile(null);
      setImagePreviewUrl('');
      setPhotoInputKey((current) => current + 1);
      setGalleryFiles([]);
      setGalleryPreviewUrls([]);
      setGalleryInputKey((current) => current + 1);
    } catch (err: any) {
      if (uploadedVideoPath) {
        await supabase.storage.from(PRODUCT_VIDEO_BUCKET).remove([uploadedVideoPath]);
      }
      if (uploadedPhotoPaths.length > 0) {
        try {
          await removeMarketplaceProductPhotos(supabase, uploadedPhotoPaths);
        } catch (cleanupError) {
          console.error('Unable to remove unused product photos.', cleanupError);
        }
      }

      console.error('Unable to create marketplace product.', {
        message: err?.message,
        code: err?.code,
        details: err?.details,
        hint: err?.hint,
      });
      setError(
        err?.message ||
          'Unable to create the product.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main
        style={{
          minHeight: '100vh',
          background: '#fbf6e9',
          padding: 40,
          textAlign: 'center',
        }}
      >
        Loading product form...
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#fbf6e9',
        padding: '32px 20px 60px',
      }}
    >
      <div
        style={{
          maxWidth: 1000,
          margin: '0 auto',
        }}
      >
        {/* Header */}
        <div
          style={{
            background: '#06432e',
            color: '#fff',
            borderRadius: 18,
            padding: '24px 28px',
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 20,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 13,
                  opacity: 0.8,
                  marginBottom: 6,
                }}
              >
                BODHI MART SELLER PORTAL
              </div>

              <h1
                style={{
                  margin: 0,
                  fontSize: 30,
                }}
              >
                Add Product
              </h1>

              {seller && (
                <p
                  style={{
                    margin: '8px 0 0',
                    opacity: 0.9,
                  }}
                >
                  {seller.shop_name} •{' '}
                  {seller.seller_id}
                </p>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                gap: 10,
              }}
            >
              <Link
                href="/bodhimart/seller/products"
                style={{
                  background:
                    'rgba(255,255,255,0.14)',
                  color: '#fff',
                  padding: '10px 16px',
                  borderRadius: 10,
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                My Products
              </Link>

              <Link
                href="/bodhimart/seller/dashboard"
                style={{
                  background: '#fff',
                  color: '#06432e',
                  padding: '10px 16px',
                  borderRadius: 10,
                  textDecoration: 'none',
                  fontWeight: 700,
                }}
              >
                Dashboard
              </Link>
            </div>
          </div>
        </div>

        {/* Messages */}
        {error && (
          <div
            style={{
              background: '#fef2f2',
              color: '#991b1b',
              border: '1px solid #fecaca',
              borderRadius: 12,
              padding: 15,
              marginBottom: 20,
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            style={{
              background: '#ecfdf5',
              color: '#166534',
              border: '1px solid #bbf7d0',
              borderRadius: 12,
              padding: 15,
              marginBottom: 20,
            }}
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Basic Information */}
          <Section title="Basic Product Information">
            <div className="form-grid">
              <Field
                label="Product Name"
                required
              >
                <input
                  value={form.name}
                  onChange={(e) =>
                    updateField(
                      'name',
                      e.target.value
                    )
                  }
                  placeholder="Example: Layer Poultry Feed"
                  style={inputStyle}
                />
              </Field>

              <Field label="SKU">
                <input
                  value={form.sku}
                  onChange={(e) =>
                    updateField(
                      'sku',
                      e.target.value
                    )
                  }
                  placeholder="Example: LAYER-FEED-001"
                  style={inputStyle}
                />
              </Field>

              <Field
                label="Category"
                required
              >
                <select
                  value={form.category_id}
                  onChange={(e) =>
                    updateField(
                      'category_id',
                      e.target.value
                    )
                  }
                  style={inputStyle}
                >
                  <option value="">
                    Select Category
                  </option>

                  {categories.filter((category) => !category.parent_id).map((category) => {
                    const children = categories.filter((item) => item.parent_id === category.id);
                    if (!children.length) {
                      return <option key={category.id} value={category.id}>{category.name}</option>;
                    }
                    return (
                      <optgroup key={category.id} label={category.name}>
                        <option value={category.id}>{category.name} — General</option>
                        {children.map((item) => (
                          <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </Field>

              <Field label="Brand">
                <input
                  value={form.brand}
                  onChange={(e) =>
                    updateField(
                      'brand',
                      e.target.value
                    )
                  }
                  placeholder="Example: Bodhi"
                  style={inputStyle}
                />
              </Field>
            </div>

            <Field label="Add photo from this device">
              <input
                key={photoInputKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  handlePhotoSelection(e.currentTarget.files?.[0] || null)
                }
                style={inputStyle}
              />
              <p style={{ margin: '6px 0 0', color: '#6b7280', fontSize: 12 }}>
                Choose a JPG, PNG, or WebP photo up to 10 MB.
              </p>
            </Field>

            <Field label={`Upload Images · ${coverCount + galleryCount}/10 photos`}>
              <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#789583] bg-[#fffaf0] text-sm font-semibold text-[#06432e] focus-within:ring">
                <span className="text-xl" aria-hidden="true">+</span> Add photos
                <input key={galleryInputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple
                  disabled={saving} className="sr-only" onChange={(event) => handleGallerySelection(event.currentTarget.files)} />
              </label>
              <p style={{ margin: '6px 0 0', color: '#6b7280', fontSize: 12 }}>
                Select up to nine extra JPG, PNG, or WebP photos, 10 MB each.
                If no main photo is set, the first selected photo becomes the cover.
              </p>
              {galleryPreviewUrls.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {galleryPreviewUrls.map((url, index) => (
                    <div key={url} className="relative">
                      <Image
                      src={url}
                      alt={`Additional product photo ${index + 1}`}
                      width={96}
                      height={76}
                      loader={marketplacePhotoLoader}
                      unoptimized
                      className="h-[76px] w-24 rounded-lg border border-gray-200 bg-white object-contain p-1"
                    />
                      <button type="button" disabled={saving} aria-label={`Remove new photo ${index + 1}`}
                        onClick={() => replaceGalleryFiles(galleryFiles.filter((_, position) => position !== index))}
                        className="absolute right-0 top-0 grid size-6 place-items-center rounded-full bg-white font-bold text-[#06432e] shadow">×</button>
                    </div>
                  ))}
                </div>
              )}
            </Field>

            <Field label="Or add a photo URL">
              <input
                type="url"
                value={form.image_url}
                onChange={(e) => {
                  setImageFile(null);
                  setImagePreviewUrl('');
                  setPhotoInputKey((current) => current + 1);
                  updateField('image_url', e.target.value);
                }}
                placeholder="https://example.com/product-photo.jpg"
                style={inputStyle}
              />
              <p style={{ margin: '6px 0 0', color: '#6b7280', fontSize: 12 }}>
                Optional alternative. Use a direct HTTPS link to a clear product photo.
              </p>
              {(imagePreviewUrl || form.image_url.trim().startsWith('https://')) && (
                <Image
                  src={imagePreviewUrl || form.image_url.trim()}
                  alt="Product photo preview"
                  width={132}
                  height={96}
                  loader={marketplacePhotoLoader}
                  unoptimized
                  loading="lazy"
                  style={{
                    display: 'block',
                    width: 132,
                    height: 96,
                    objectFit: 'contain',
                    marginTop: 10,
                    border: '1px solid #e5e7eb',
                    borderRadius: 10,
                    background: '#f8faf7',
                  }}
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </Field>

            <Field label="Product or reference link">
              <input type="url" value={form.external_url} onChange={(e) => updateField('external_url', e.target.value)} placeholder="https://your-site.example/product" maxLength={2000} style={inputStyle} />
              <p style={{ margin: '6px 0 0', color: '#6b7280', fontSize: 12 }}>Optional HTTPS link to product details, a demonstration video, or supporting information. It will appear on the public listing.</p>
            </Field>

            <Field label="Description *">
              <textarea
                value={form.description}
                onChange={(e) =>
                  updateField(
                    'description',
                    e.target.value
                  )
                }
                placeholder="Include contents, pack size, quality and intended use."
                rows={5}
                minLength={20}
                maxLength={1000}
                required
                style={{
                  ...inputStyle,
                  resize: 'vertical',
                }}
              />
              <p className="mt-1 text-xs text-gray-500">
                {form.description.trim().length}/1,000 characters · at least 20 required
              </p>
            </Field>
          </Section>

          {/* Quantity */}
          <div className="mb-5">
            <ProductVideoField file={videoFile} onChange={setVideoFile} client={supabase} disabled={saving} />
          </div>

          <Section title="Product Measurement">
            <div className="form-grid">
              <Field label="Pack or measurement unit *">
                <input
                  value={form.unit}
                  onChange={(e) =>
                    updateField(
                      'unit',
                      e.target.value
                    )
                  }
                  placeholder="kg, piece, pack, bag or litre"
                  maxLength={30}
                  required
                  style={inputStyle}
                />
              </Field>

              <Field label="Weight">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.weight}
                  onChange={(e) =>
                    updateField(
                      'weight',
                      e.target.value
                    )
                  }
                  placeholder="Example: 50"
                  style={inputStyle}
                />
              </Field>

              <Field
                label="Minimum Order Quantity"
                required
              >
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={
                    form.minimum_order_quantity
                  }
                  onChange={(e) =>
                    updateField(
                      'minimum_order_quantity',
                      e.target.value
                    )
                  }
                  style={inputStyle}
                />
              </Field>

              <Field label="Maximum Order Quantity">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={
                    form.maximum_order_quantity
                  }
                  onChange={(e) =>
                    updateField(
                      'maximum_order_quantity',
                      e.target.value
                    )
                  }
                  placeholder="Optional"
                  style={inputStyle}
                />
              </Field>
            </div>
          </Section>

          {/* Pricing */}
          <Section title="Pricing">
            <div className="form-grid">
              <Field
                label="MRP"
                required
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.mrp}
                  onChange={(e) =>
                    updateField(
                      'mrp',
                      e.target.value
                    )
                  }
                  placeholder="₹ 0.00"
                  style={inputStyle}
                />
              </Field>

              <Field
                label="Selling Price"
                required
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.selling_price}
                  onChange={(e) =>
                    updateField(
                      'selling_price',
                      e.target.value
                    )
                  }
                  placeholder="₹ 0.00"
                  style={inputStyle}
                />
              </Field>

              <Field label="Tax Percentage">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.tax_percent}
                  onChange={(e) =>
                    updateField(
                      'tax_percent',
                      e.target.value
                    )
                  }
                  placeholder="0"
                  style={inputStyle}
                />
              </Field>
            </div>

            {form.mrp &&
              form.selling_price &&
              Number(form.mrp) >
                Number(form.selling_price) && (
                <div
                  style={{
                    marginTop: 12,
                    background: '#f0fdf4',
                    color: '#166534',
                    borderRadius: 9,
                    padding: 12,
                    fontSize: 14,
                  }}
                >
                  Customer saving:{' '}
                  <strong>
                    ₹
                    {(
                      Number(form.mrp) -
                      Number(
                        form.selling_price
                      )
                    ).toLocaleString('en-IN', {
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </div>
              )}
          </Section>

          {/* Delivery */}
          <Section title="Delivery">
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={form.delivery_available}
                onChange={(e) =>
                  updateField(
                    'delivery_available',
                    e.target.checked
                  )
                }
                style={{
                  width: 18,
                  height: 18,
                }}
              />

              <span
                style={{
                  fontWeight: 600,
                }}
              >
                Delivery available for this
                product
              </span>
            </label>

            <p
              style={{
                color: '#6b7280',
                fontSize: 13,
                marginTop: 8,
              }}
            >
              Delivery availability can be
              controlled for each product.
            </p>
          </Section>

          {/* Product Status */}
          <Section title="Product Status">
            <div
              style={{
                background: '#f8faf8',
                borderRadius: 10,
                padding: 14,
                color: '#4b5563',
                fontSize: 14,
              }}
            >
              New products are submitted as{' '}
              <strong>PENDING</strong> for administrator review.
              They become visible to customers only after approval.
            </div>
          </Section>

          {/* Submit */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginTop: 24,
            }}
          >
            <Link
              href="/bodhimart/seller/products"
              style={{
                border: '1px solid #d1d5db',
                background: '#fff',
                color: '#374151',
                padding: '12px 20px',
                borderRadius: 10,
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              style={{
                border: 0,
                background: saving
                  ? '#9ca3af'
                  : '#06432e',
                color: '#fff',
                padding: '12px 24px',
                borderRadius: 10,
                fontWeight: 700,
                cursor: saving
                  ? 'not-allowed'
                  : 'pointer',
              }}
            >
              {saving
                ? 'Saving Product...'
                : 'Create Product'}
            </button>
          </div>
        </form>
      </div>

      <style jsx>{`
        .form-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        @media (max-width: 700px) {
          .form-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </main>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      style={{
        background: '#fff',
        borderRadius: 16,
        border: '1px solid #e5e7eb',
        padding: 24,
        marginBottom: 20,
      }}
    >
      <h2
        style={{
          margin: '0 0 20px',
          fontSize: 19,
          color: '#06432e',
        }}
      >
        {title}
      </h2>

      {children}
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label
        style={{
          display: 'block',
          marginBottom: 7,
          fontSize: 13,
          fontWeight: 700,
          color: '#374151',
        }}
      >
        {label}
        {required && (
          <span
            style={{
              color: '#dc2626',
              marginLeft: 3,
            }}
          >
            *
          </span>
        )}
      </label>

      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  border: '1px solid #d1d5db',
  borderRadius: 9,
  padding: '11px 12px',
  fontSize: 14,
  background: '#fff',
  outline: 'none',
};
