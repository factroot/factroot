import unittest

from backend.keyword_extractor import (
    build_x_search_query,
    extract_keywords,
    select_search_keywords,
)


class KeywordExtractionTests(unittest.TestCase):
    def test_stop_words_and_duplicates_are_removed(self):
        text = "وزارة وزارة التعليم في السعودية عن التعليم"
        keywords = extract_keywords(text)

        self.assertEqual(len(keywords), 3)
        self.assertNotIn("في", keywords)
        self.assertEqual(len(keywords), len(set(keywords)))

    def test_selects_30_percent_of_unique_terms(self):
        words = [f"موضوع{index}" for index in range(1, 21)]
        text = " في ".join(words)

        selected = select_search_keywords(text)

        self.assertEqual(len(selected), 6)
        self.assertTrue(set(selected).issubset(set(words)))

    def test_short_news_uses_all_terms_when_fewer_than_five_exist(self):
        text = "وزارة التعليم أعلنت قرارًا جديدًا"
        selected = select_search_keywords(text)

        self.assertEqual(len(selected), len(extract_keywords(text)))
        self.assertLessEqual(len(selected), 5)

    def test_late_specific_phrase_can_outrank_early_single_words(self):
        text = "خبر في تقرير عن اعلان خلال رصد من البنك المركزي السعودي"
        selected = select_search_keywords(text)

        self.assertIn("البنك", selected)
        self.assertIn("المركزي", selected)
        self.assertIn("السعودي", selected)

    def test_selection_never_exceeds_twenty_terms(self):
        words = [f"موضوع{index}" for index in range(1, 81)]
        text = " في ".join(words)

        selected = select_search_keywords(text)

        self.assertEqual(len(selected), 20)

    def test_x_query_uses_or_and_respects_full_archive_length(self):
        words = [f"معلومةمهمة{index}" for index in range(1, 21)]
        query = build_x_search_query("spagov", words)

        self.assertTrue(query.startswith("from:spagov ("))
        self.assertIn(" OR ", query)
        self.assertTrue(query.endswith(") -is:retweet"))
        self.assertLessEqual(len(query), 1024)


if __name__ == "__main__":
    unittest.main()
