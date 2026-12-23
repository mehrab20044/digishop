import { CategoryPicture } from "./CategoryDirectory";
import {
  categoryLink,
  flattenCategoryTree,
  useCategoryTree,
} from "./category-data";

import "./category-dropdown.css";

export default function CategoryBrowser({ search }) {
  const { data } = useCategoryTree();
  const params = new URLSearchParams(search);

  const ids = [
    ...new Set(
      [
        params.get("category"),
        ...(params.get("categories") || "").split(","),
      ].filter((id) => /^[1-9][0-9]*$/.test(id || "")),
    ),
  ];

  const flat = flattenCategoryTree(data);
  const selected = ids
    .map((id) => flat.find((row) => String(row.id) === id))
    .filter(Boolean);

  const current = selected.length === 1 ? selected[0] : null;

  if (!current) return null;

  return (
    <section className="dg-category-context" aria-label="مسیر دسته‌بندی">
      <nav className="dg-breadcrumb" aria-label="مسیر فعلی">
        <a href="/">فروشگاه</a>
        <span aria-hidden="true">/</span>
        <a href="/products">همهٔ کالاها</a>

        {current.path.map((part, index) => (
          <span className="dg-breadcrumb-part" key={part.id}>
            <span aria-hidden="true">/</span>

            {index === current.path.length - 1 ? (
              <strong aria-current="page">{part.name}</strong>
            ) : (
              <a href={categoryLink(search, part)}>{part.name}</a>
            )}
          </span>
        ))}
      </nav>

      {current.children?.length > 0 && (
        <div className="dg-child-links" aria-label="زیرشاخه‌ها">
          {current.children.map((child) => (
            <a key={child.id} href={categoryLink(search, child)}>
              <CategoryPicture category={child} />
              {child.name}
              <span aria-hidden="true">‹</span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
