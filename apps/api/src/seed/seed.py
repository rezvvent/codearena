import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from src.core.config import settings
from src.core.security import get_password_hash
from src.models import (
    User,
    UserRole,
    Problem,
    TestCase,
)

logger = logging.getLogger(__name__)


async def seed_admin(db: AsyncSession) -> User:
    """Ensure the administrator account is present in the database."""
    stmt = select(User).where(
        (User.username == settings.ADMIN_USERNAME) | (User.email == settings.ADMIN_EMAIL)
    )
    result = await db.execute(stmt)
    admin_user = result.scalar_one_or_none()

    if not admin_user:
        logger.info("Creating default administrator account: %s", settings.ADMIN_USERNAME)
        admin_user = User(
            username=settings.ADMIN_USERNAME,
            email=settings.ADMIN_EMAIL,
            password_hash=get_password_hash(settings.ADMIN_PASSWORD),
            role=UserRole.ADMIN,
        )
        db.add(admin_user)
        await db.commit()
        await db.refresh(admin_user)
        logger.info("Admin account successfully created.")
    else:
        logger.info("Admin account already exists.")

    return admin_user


async def seed_sample_problems(db: AsyncSession, admin_user: User) -> None:
    """Seed initial competitive programming problems if the database has no problems."""
    stmt = select(Problem)
    result = await db.execute(stmt)
    if result.first() is not None:
        return

    logger.info("Seeding initial problems into database...")

    # Problem 1: Watermelon
    watermelon = Problem(
        code="A",
        title="Watermelon",
        statement_md=(
            "One hot summer day Pete and his friend Billy decided to buy a watermelon. "
            "They chose the biggest and the ripest one, in their opinion. After that the watermelon "
            "was weighed, and the scales showed $w$ kilos. They rushed home, dying of thirst, and decided to "
            "divide the berry, however they faced a hard problem.\n\n"
            "Pete and Billy are great fans of even numbers, that's why they want to divide the watermelon in "
            "such a way that each of the two parts weighs **even number of kilos**, at the same time it is not "
            "obligatory that the parts are equal. The parts must have positive weight.\n\n"
            "Help Pete and Billy: check whether they can divide the watermelon in the way they want."
        ),
        input_md="The first (and the only) input line contains integer number $w$ ($1 \\le w \\le 100$) — the weight of the watermelon bought by the boys.",
        output_md="Print `YES`, if the boys can divide the watermelon into two parts, each of them weighing even number of kilos; and `NO` in the opposite case.",
        notes_md="For example, the boys can divide the watermelon into two parts of $2$ and $6$ kilos respectively (another variant — two parts of $4$ and $4$ kilos).",
        difficulty=800,
        time_limit_ms=1000,
        memory_limit_mb=256,
        is_published=True,
        created_by_id=admin_user.id,
    )
    db.add(watermelon)
    await db.flush()

    watermelon_tests = [
        TestCase(problem_id=watermelon.id, input_data="8\n", expected_output="YES\n", is_sample=True, order_index=1),
        TestCase(problem_id=watermelon.id, input_data="3\n", expected_output="NO\n", is_sample=False, order_index=2),
        TestCase(problem_id=watermelon.id, input_data="2\n", expected_output="NO\n", is_sample=False, order_index=3),
        TestCase(problem_id=watermelon.id, input_data="4\n", expected_output="YES\n", is_sample=False, order_index=4),
        TestCase(problem_id=watermelon.id, input_data="100\n", expected_output="YES\n", is_sample=False, order_index=5),
        TestCase(problem_id=watermelon.id, input_data="99\n", expected_output="NO\n", is_sample=False, order_index=6),
    ]
    db.add_all(watermelon_tests)

    # Problem 2: Way Too Long Words
    words = Problem(
        code="B",
        title="Way Too Long Words",
        statement_md=(
            "Sometimes some words like `localization` or `internationalization` are so long that writing them many times in one text is quite tiresome.\n\n"
            "Let's consider a word **too long**, if its length is **strictly more than 10 characters**. All too long words should be replaced with a special abbreviation.\n\n"
            "This abbreviation is made like this: we write down the first and the last letter of a word and between them we write the number of letters between the first and the last letters. "
            "That number is in decimal system and doesn't contain any leading zeroes.\n\n"
            "Thus, `localization` will be spelt as `l10n`, and `internationalization` will be spelt as `i18n`."
        ),
        input_md="The first line contains an integer $n$ ($1 \\le n \\le 100$). Each of the following $n$ lines contains one word. All the words consist of lowercase Latin letters and possess lengths of from $1$ to $100$ characters.",
        output_md="Print $n$ lines. The $i$-th line should contain the result of replacing the $i$-th word from the input data.",
        notes_md=None,
        difficulty=800,
        time_limit_ms=1000,
        memory_limit_mb=256,
        is_published=True,
        created_by_id=admin_user.id,
    )
    db.add(words)
    await db.flush()

    words_tests = [
        TestCase(
            problem_id=words.id,
            input_data="4\nword\nlocalization\ninternationalization\npneumonoultramicroscopicsilicovolcanoconiosis\n",
            expected_output="word\nl10n\ni18n\np43s\n",
            is_sample=True,
            order_index=1,
        ),
        TestCase(
            problem_id=words.id,
            input_data="2\nhello\ncodearena\n",
            expected_output="hello\ncodearena\n",
            is_sample=False,
            order_index=2,
        ),
        TestCase(
            problem_id=words.id,
            input_data="1\nabcdefghijk\n",
            expected_output="a9k\n",
            is_sample=False,
            order_index=3,
        ),
    ]
    db.add_all(words_tests)

    # Problem 3: Next Round
    next_round = Problem(
        code="C",
        title="Next Round",
        statement_md=(
            "\"Contestant who earns a score equal to or greater than the $k$-th place finisher's score will advance to the next round, as long as the contestant earns a positive score...\" — an excerpt from contest rules.\n\n"
            "A total of $n$ participants took part in the contest ($n \\ge k$), and you already know their scores. Calculate how many participants will advance to the next round."
        ),
        input_md="The first line of the input contains two integers $n$ and $k$ ($1 \\le k \\le n \\le 50$) separated by a single space.\n\nThe second line contains $n$ space-separated integers $a_1, a_2, \\dots, a_n$ ($0 \\le a_i \\le 100$), where $a_i$ is the score earned by the participant who got the $i$-th place. The given sequence is non-increasing (that is, for all $i$ from $1$ to $n - 1$ the following condition is fulfilled: $a_i \\ge a_{i+1}$).",
        output_md="Output the number of participants who advance to the next round.",
        notes_md="In the first example the participant on the 5th place earned 7 points. As the participant on the 6th place also earned 7 points, there are 6 advancers.\n\nIn the second example nobody got a positive score.",
        difficulty=800,
        time_limit_ms=1000,
        memory_limit_mb=256,
        is_published=True,
        created_by_id=admin_user.id,
    )
    db.add(next_round)
    await db.flush()

    next_round_tests = [
        TestCase(
            problem_id=next_round.id,
            input_data="8 5\n10 9 8 7 7 7 5 5\n",
            expected_output="6\n",
            is_sample=True,
            order_index=1,
        ),
        TestCase(
            problem_id=next_round.id,
            input_data="4 2\n0 0 0 0\n",
            expected_output="0\n",
            is_sample=True,
            order_index=2,
        ),
        TestCase(
            problem_id=next_round.id,
            input_data="5 1\n1 1 1 1 1\n",
            expected_output="5\n",
            is_sample=False,
            order_index=3,
        ),
    ]
    db.add_all(next_round_tests)

    await db.commit()
    logger.info("Sample problems seeded successfully.")
