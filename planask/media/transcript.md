# PlanZ and PlanAsk

English narration · 2:12 · Easton

## 0:00–0:06 · The budget surprise

Emma’s team has spent just half the budget for their company party.

So ordering a few more prizes should be fine, right?

## 0:06–0:26 · From an idea to a plan

PlanZ helps teams organize events. PlanAsk, its AI assistant, helps them plan and track progress.

It started with an annual company party for 350 guests.

Emma picks a duration, a theme, an awards ceremony, and a lucky draw.

PlanAsk turns those choices into a schedule with deadlines and estimated costs.

## 0:26–0:45 · When the bills arrive

Then the bills arrive. Emma has 66 expenses to check against 11 budget categories.

Emma could group the expenses in a spreadsheet and check each total. Or she could ask, “Which categories are over budget, and by how much?”

The SQL agent reads the event database. It groups expenses by category and compares each total with its budget.

## 0:45–0:56 · The budget decision

Gifts and prizes are 16.9 million dong over. Design and printing are 6.7 million over.

Now Emma knows to check with finance before she approves more prizes.

## 0:56–1:11 · Who needs a hand?

What about the schedule? James, the team lead, asks how many tasks are overdue. Twenty-six.

So who has the most? PlanAsk remembers he means overdue tasks. Alex Brooks has six.

James tells Emma that Alex from production could use a hand.

## 1:11–1:25 · Emma’s own chat

In her own chat, Emma asks, “Which of Alex’s overdue tasks haven’t started?”

There are two people named Alex. Instead of guessing, PlanAsk lets Emma choose.

She picks Alex Brooks. Now she can help with the lighting quote and the opening act review.

## 1:25–1:49 · How the SQL agent works

So how can AI query the database without changing it? And what does that cost?

James asked for a count by owner. A query builder handled that. For Emma’s budget comparison, the model generated SQL.

A guard checks the query before it runs. No inserts, edits, or deletes. Only this event’s data.

PlanAsk checks the result, too. Six overdue tasks for Alex, but only two that haven’t started.

## 1:49–2:06 · Held-out evaluation

Our test covered 38 conversations in English and Vietnamese, including follow-ups and ambiguous questions. Of 120 replies, 96 were graded correct. Median response time? 5.6 seconds. Estimated model cost? About a dollar per thousand messages.

## 2:06–2:12 · What the team learned

Now Emma knows when to pause a purchase, and James knows who needs a hand.

*On screen* · PlanAsk. From event plans to informed decisions.

PlanAsk AI backend · Khang Tran

---

The chat UI replays sample English replies. The two query paths illustrate recorded examples h21-t2 and h11-t3 from the original Vietnamese evaluation. The examples on the test slide refer to overlapping message attributes. The 96 correct responses reflect the original grading of 120 messages from 38 held-out conversations. A later grading round produced a different score. The cost estimate covers model tokens at the rates used for that run.
