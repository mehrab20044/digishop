from itertools import combinations
from urllib.parse import unquote

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from products.models import Category, Product
from products.services.category_query_service import filter_category_branches, public_category_tree
from products.services.category_url_service import PREFIX, resolve_path


class Command(BaseCommand):
    help = "Check category URLs and all single and pairwise catalog filters against direct memberships."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Local development only.")
        parents = dict(Category.objects.values_list("id", "parent_id"))
        expected = {pk: set() for pk in parents}
        if not parents or not Product.objects.exists():
            raise CommandError("Seed the catalog first.")
        pending = public_category_tree()
        seen = set()
        while pending:
            node = pending.pop()
            pk = node["id"]
            path = unquote(node["url"].removeprefix(PREFIX))
            resolved = resolve_path(path)
            if pk in seen or not resolved or resolved[0].pk != pk or resolved[1] != path:
                raise CommandError(f"Invalid category URL or repeated node: {pk}")
            seen.add(pk)
            pending.extend(node["children"])
        if seen != set(parents):
            raise CommandError("Missing nodes in public tree.")

        # Walk upwards from each direct assignment independently of the filter's descendant traversal.
        for product in Product.objects.prefetch_related("categories"):
            for category in [product.category_id, *(c.pk for c in product.categories.all())]:
                while category is not None:
                    expected[category].add(product.pk)
                    category = parents[category]

        def check(ids, target, match_any=False):
            qs = filter_category_branches(Product.objects.all(), ids, match_any=match_any)
            actual = list(qs.values_list("pk", flat=True))
            if len(actual) != len(target) or set(actual) != target:
                raise CommandError(f"Mismatch for {ids}, any={match_any}, difference={set(actual) ^ target}, "
                                   f"duplicates={len(actual) - len(set(actual))}")

        for pk, target in expected.items():
            check([pk], target)
        for a, b in combinations(expected, 2):
            check([a, b], expected[a] & expected[b])
            check([a, b], expected[a] | expected[b], match_any=True)
        self.stdout.write(f"Passed {len(expected)} paths and {len(expected)**2} filter checks.")

