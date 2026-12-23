Feature: Fees

    @regression @referenceData @fees @ARCPOC-2022
    Scenario Outline: Verify Fees search functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Clicks On The Link Using Exact Text Match "Fees"
        And User Sees Title of Page Contains "Fees"
        And User Verify The Page Path Matches "^/reference-data/fees$"
        And User Sees Page Heading "Fees"
        And User Should See The Textbox "Reference"
        And User Should See The Textbox "Description"
        And User Should See The Date Field "Active on"
        And User Verifies The Date field "Active on" Has Value "today"
        When User Clears The Date Field "Active on"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem" Containing "Enter day, month and year"
        Then User Enters "1234567890123" Into The "Reference" Textbox
        And User Enters "<MaxLengthDescription>X" Into The "Description" Textbox
        When User Set Date Field "Active on" To "31/02/2025"
        And User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Reference must be 12 characters or fewer Description must be 250 characters or fewer Enter a valid date"
        And User Verifies The "Description" Textbox Has Value "<MaxLengthDescription>X"
        # Values at both limits are accepted and show the empty-results message.
        When User Clicks On The "Clear search" Button
        Then User Enters "123456789012" Into The "Reference" Textbox
        And User Enters "<MaxLengthDescription>" Into The "Description" Textbox
        When User Clicks On The "Search" Button
        Then User See "No fees found. Try different filters." On The Page
        And User Should Not See The Table "Fees"
        # Search by partial reference, then by partial description, then combine both.
        When User Clicks On The "Clear search" Button
        Then User Enters "o1.1" Into The "Reference" Textbox
        When User Set Date Field "Active on" To "21/12/2026"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Fees" With Values:
            | Reference | Description                         | Amount | Start date  | End date    |
            | CO1.1     | JP perform function away from court | £30.00 | 13 Jul 2026 | No end date |
        When User Clicks On The "Clear search" Button
        Then User Enters "perform function away from court" Into The "Description" Textbox
        When User Set Date Field "Active on" To "21/12/2026"
        And User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount |
            | CO1.1     | £30.00 |
        Then User Enters "o1.1" Into The "Reference" Textbox
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount |
            | CO1.1     | £30.00 |
        And User Checks Accessibility Of The Current Page
        # Changing only the submitted date changes the matching fees.
        When User Set Date Field "Active on" To "01/01/1900"
        And User Clicks On The "Search" Button
        Then User See "No fees found. Try different filters." On The Page
        When User Clicks On The "Clear search" Button
        Then User Verifies The "Reference" Textbox Is Empty
        And User Verifies The "Description" Textbox Is Empty
        And User Verifies The Date field "Active on" Has Value "today"
        And User Should Not See The Table "Fees"

        Examples:
            | MaxLengthDescription                                                                                                                                                                                                                                       |
            | 0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789 |

    @regression @referenceData @fees @ARCPOC-2022
    Scenario: Verify Fees sorting behaviour and retained results
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Clicks On The Link Using Exact Text Match "Fees"
        And User Sees Page Heading "Fees"
        And User Enters "CO" Into The "Reference" Textbox
        When User Set Date Field "Active on" To "21/12/2026"
        And User Clicks On The "Search" Button
        Then User Should See The Table "Fees"
        And User Should See Table "Fees" Header "Reference" Has Sort Order "ascending"
        And User Should See Table "Fees" Header "Description" Has Sort Order "none"
        And User Should See Table "Fees" Header "Amount" Has Sort Order "none"
        And User Should See Table "Fees" Header "Start date" Has Sort Order "none"
        And User Should See Table "Fees" Header "End date" Has Sort Order "none"
        # Sorting and pagination use the last submitted filters, not the edited date.
        When User Set Date Field "Active on" To "01/01/1900"
        # Reference is initially ascending, so the first click reverses the sort order.
        And User Clicks On Table Header "Reference" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Reference" Has Sort Order "descending"
        When User Goes To Next Page
        Then User Should See The Button "Search" Is Enabled
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        # Fees results persist when navigating away and back.
        And User Should See Table "Fees" Has Rows
        Then User Clicks On The Link Using Exact Text Match "Standard applicants"
        And User Sees Page Heading "Standard applicants"
        And User Clicks On The Link Using Exact Text Match "Fees"
        Then User Should See Table "Fees" Has Rows
        And User Verifies The "Reference" Textbox Has Value "CO"
        And User Verifies The Date field "Active on" Has Value "01/01/1900"
        # Sort order and current page are retained when returning to Fees.
        And User Should See Table "Fees" Header "Reference" Has Sort Order "descending"
        And User Should See The Element "nav[aria-label='Pagination'] a[aria-label='Page 2'][aria-current='page']"
        When User Clicks On Table Header "Reference" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Reference" Has Sort Order "ascending"
        When User Is On First Page
        # Verify ascending and descending sorting for Description, Start date and End date.
        When User Clicks On Table Header "Description" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Description" Has Sort Order "ascending"
        And User Should See Table "Fees" Header "Reference" Has Sort Order "none"
        When User Clicks On Table Header "Description" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Description" Has Sort Order "descending"
        When User Clicks On Table Header "Start date" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Start date" Has Sort Order "ascending"
        When User Clicks On Table Header "Start date" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Start date" Has Sort Order "descending"
        When User Clicks On Table Header "End date" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "End date" Has Sort Order "ascending"
        When User Clicks On Table Header "End date" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "End date" Has Sort Order "descending"
        # Use the two warrant fees to check numeric sorting of amounts.
        When User Clicks On The "Clear search" Button
        Then User Enters "o10." Into The "Reference" Textbox
        And User Enters "Warrant of commitment" Into The "Description" Textbox
        When User Set Date Field "Active on" To "21/12/2026"
        And User Clicks On The "Search" Button
        Then User Should See Table "Fees" Header "Reference" Has Sort Order "ascending"
        When User Clicks On Table Header "Amount" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Amount" Has Sort Order "ascending"
        And User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount |
            | CO10.2    | £47.00 |
        When User Clicks On Table Header "Amount" In Table "Fees"
        Then User Should See The Button "Search" Is Enabled
        And User Should See Table "Fees" Header "Amount" Has Sort Order "descending"
        And User Should See Row 1 In Table "Fees" With Values:
            | Reference | Amount  |
            | CO10.1    | £218.00 |
